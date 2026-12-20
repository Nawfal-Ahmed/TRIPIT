import { Router } from "express";
import { Trip } from "../models/Trip.js";
import { getUserFromRequest } from "../lib/auth.js";
import {
  CreateItemInputSchema,
  CreateTripInputSchema,
  ReorderItemsInputSchema,
  UpdateItemInputSchema,
  UpdateTripInputSchema,
} from "../lib/schemas.js";
import {
  createOrRotateShareLink,
  createTripDoc,
  getTripById,
  listTripsByUser,
  recomputeDayLegs,
  serializeTrip,
} from "../lib/repository.js";
import { generateIcs, generateMapsLinksPayload, generateMarkdown } from "../lib/exports.js";
import { getSwapAlternatives, runCurationPipeline } from "../pipeline/curate-trip.js";
import { minutesToTime, roundToNearest5, timeToMinutes } from "../lib/utils.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return res.json({ trips: [] });
    const trips = await listTripsByUser(user.id);
    res.json({ trips });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const parsed = CreateTripInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid trip details", details: parsed.error.flatten() });
    }
    const user = await getUserFromRequest(req);
    const trip = await createTripDoc(parsed.data, user?.id ?? null);
    res.status(201).json({ trip });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:id", async (req, res) => {
  const trip = await getTripById(req.params.id);
  if (!trip) return res.status(404).json({ error: "Trip not found" });
  res.json({ trip });
});

router.patch("/:id", async (req, res) => {
  try {
    const parsed = UpdateTripInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid update payload", details: parsed.error.flatten() });
    }
    const doc = await Trip.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Trip not found" });

    const prevMode = doc.constraints?.travelMode;
    if (parsed.data.title !== undefined) doc.title = parsed.data.title;
    if (parsed.data.budgetTier !== undefined) doc.budgetTier = parsed.data.budgetTier;
    if (parsed.data.pace !== undefined) doc.pace = parsed.data.pace;
    if (parsed.data.interests !== undefined) doc.interests = parsed.data.interests;
    if (parsed.data.constraints) {
      const existingConstraints = doc.constraints?.toObject?.() ?? {};
      const existingBases =
        existingConstraints.regionBases instanceof Map
          ? Object.fromEntries(existingConstraints.regionBases.entries())
          : existingConstraints.regionBases && typeof existingConstraints.regionBases === "object"
          ? { ...existingConstraints.regionBases }
          : {};
      const incomingBases = parsed.data.constraints.regionBases;
      const mergedBases = incomingBases
        ? { ...existingBases, ...incomingBases }
        : existingBases;
      // Remove empty values so clearing a region's base unsets it cleanly
      for (const [k, v] of Object.entries(mergedBases)) {
        if (!String(v ?? "").trim()) delete mergedBases[k];
      }
      doc.constraints = {
        ...existingConstraints,
        ...parsed.data.constraints,
        regionBases: mergedBases,
      };
      doc.markModified("constraints");
    }
    if (parsed.data.constraints?.travelMode && parsed.data.constraints.travelMode !== prevMode) {
      for (const day of doc.days) {
        recomputeDayLegs(day, parsed.data.constraints.travelMode, doc.pace, true);
      }
    }
    await doc.save();
    res.json({ trip: await serializeTrip(doc.toObject()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Trip.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Trip not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/generate", async (req, res) => {
  const acceptsStream = req.headers.accept?.includes("text/event-stream");
  if (!acceptsStream) {
    try {
      const trip = await runCurationPipeline(req.params.id);
      return res.json({ trip });
    } catch (err) {
      const status = String(err.message).includes("not found") ? 404 : 500;
      return res.status(status).json({ error: err.message });
    }
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  try {
    await runCurationPipeline(req.params.id, { onProgress: send });
  } catch (err) {
    send({ stage: "error", message: "Generation failed", error: err.message, progress: 100 });
  } finally {
    res.end();
  }
});

router.post("/:id/days/:dayId/regenerate", async (req, res) => {
  try {
    const trip = await runCurationPipeline(req.params.id, { targetDayId: req.params.dayId });
    res.json({ trip });
  } catch (err) {
    const status = String(err.message).includes("not found") ? 404 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.post("/:id/items/reorder", async (req, res) => {
  try {
    const parsed = ReorderItemsInputSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid reorder payload" });
    const doc = await Trip.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Trip not found" });

    for (const dayOrder of parsed.data.days) {
      const day = doc.days.id(dayOrder.dayId);
      if (!day) continue;
      const byId = new Map(day.items.map((i) => [String(i._id), i]));
      const nextItems = [];
      dayOrder.itemIds.forEach((id, idx) => {
        const found = byId.get(id);
        if (found) {
          found.position = idx;
          nextItems.push(found);
        }
      });
      day.items = nextItems;
      recomputeDayLegs(day, doc.constraints?.travelMode ?? "walk", doc.pace, false);
    }
    await doc.save();
    res.json({ trip: await serializeTrip(doc.toObject()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/items", async (req, res) => {
  try {
    const parsed = CreateItemInputSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid stop payload", details: parsed.error.flatten() });
    const doc = await Trip.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Trip not found" });
    const day = doc.days.id(parsed.data.dayId);
    if (!day) return res.status(404).json({ error: "Day not found" });

    let startTime = parsed.data.startTime;
    if (!startTime) {
      if (day.items.length === 0) startTime = "09:30";
      else {
        const last = [...day.items].sort((a, b) => a.position - b.position)[day.items.length - 1];
        startTime = minutesToTime(roundToNearest5(timeToMinutes(last.startTime) + last.durationMin + 25));
      }
    }

    day.items.push({
      providerPlaceId: parsed.data.providerPlaceId ?? null,
      displayName: parsed.data.displayName,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      category: parsed.data.category,
      slotType: parsed.data.slotType,
      neighborhood: parsed.data.neighborhood ?? null,
      address: parsed.data.address ?? null,
      mapsUrl: parsed.data.mapsUrl ?? null,
      priceLevel: parsed.data.priceLevel ?? null,
      estimatedCostUsd: parsed.data.estimatedCostUsd ?? null,
      rating: parsed.data.rating ?? null,
      position: day.items.length,
      startTime,
      durationMin: parsed.data.durationMin,
      rationale: parsed.data.rationale ?? "",
      userNotes: parsed.data.userNotes ?? "",
      source: parsed.data.source ?? "user",
      isLocked: parsed.data.isLocked ?? true,
      warnings: [],
    });

    recomputeDayLegs(day, doc.constraints?.travelMode ?? "walk", doc.pace, Boolean(parsed.data.startTime));
    await doc.save();
    res.status(201).json({ trip: await serializeTrip(doc.toObject()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch("/:id/items/:itemId", async (req, res) => {
  try {
    const parsed = UpdateItemInputSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid item update" });
    const doc = await Trip.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Trip not found" });

    let foundDay = null;
    let foundItem = null;
    for (const day of doc.days) {
      const it = day.items.id(req.params.itemId);
      if (it) {
        foundDay = day;
        foundItem = it;
        break;
      }
    }
    if (!foundItem || !foundDay) return res.status(404).json({ error: "Item not found" });

    Object.entries(parsed.data).forEach(([k, v]) => {
      if (k !== "dayId" && v !== undefined) foundItem[k] = v;
    });

    if (parsed.data.durationMin != null || parsed.data.lat != null || parsed.data.lng != null) {
      recomputeDayLegs(foundDay, doc.constraints?.travelMode ?? "walk", doc.pace, Boolean(parsed.data.startTime));
    }
    await doc.save();
    res.json({ trip: await serializeTrip(doc.toObject()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id/items/:itemId", async (req, res) => {
  try {
    const doc = await Trip.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Trip not found" });

    let removed = false;
    for (const day of doc.days) {
      const it = day.items.id(req.params.itemId);
      if (it) {
        it.deleteOne();
        recomputeDayLegs(day, doc.constraints?.travelMode ?? "walk", doc.pace, false);
        removed = true;
        break;
      }
    }
    if (!removed) return res.status(404).json({ error: "Item not found" });
    await doc.save();
    res.json({ trip: await serializeTrip(doc.toObject()) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:id/items/:itemId/alternatives", async (req, res) => {
  try {
    const alternatives = await getSwapAlternatives(req.params.id, req.params.itemId, 8);
    res.json({ alternatives });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/share", async (req, res) => {
  try {
    const rotate = Boolean(req.body?.rotate);
    const shareLink = await createOrRotateShareLink(req.params.id, rotate);
    if (!shareLink) return res.status(404).json({ error: "Trip not found" });
    const fallbackOrigin = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim().replace(/\/+$/, "");
    const origin = req.headers.origin || fallbackOrigin;
    res.json({ shareLink, url: `${origin}/share/${shareLink.token}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:id/export", async (req, res) => {
  try {
    const trip = await getTripById(req.params.id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    const format = String(req.query.format || "json").toLowerCase();
    const safeSlug = trip.destinationName.split(",")[0].toLowerCase().replace(/[^a-z0-9]+/g, "-");

    if (format === "ics") {
      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="tripit-${safeSlug}.ics"`);
      return res.send(generateIcs(trip));
    }
    if (format === "md") {
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="tripit-${safeSlug}.md"`);
      return res.send(generateMarkdown(trip));
    }
    if (format === "maps") {
      return res.json(generateMapsLinksPayload(trip));
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="tripit-${safeSlug}.json"`);
    res.send(JSON.stringify(trip, null, 2));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
