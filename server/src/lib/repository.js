import { Trip } from "../models/Trip.js";
import { ShareLink, GenerationRun, PlaceQueryCache } from "../models/Caches.js";
import crypto from "node:crypto";
import {
  enumerateDates,
  estimateTravelLeg,
  minutesToTime,
  roundToNearest5,
  timeToMinutes,
} from "./utils.js";

function serializeItem(item) {
  return {
    id: String(item._id),
    providerPlaceId: item.providerPlaceId ?? null,
    displayName: item.displayName,
    lat: item.lat,
    lng: item.lng,
    category: item.category,
    slotType: item.slotType,
    neighborhood: item.neighborhood ?? null,
    address: item.address ?? null,
    mapsUrl: item.mapsUrl ?? null,
    priceLevel: item.priceLevel ?? null,
    estimatedCostUsd: item.estimatedCostUsd ?? null,
    rating: item.rating ?? null,
    position: item.position ?? 0,
    startTime: item.startTime,
    durationMin: item.durationMin,
    travelToNextMin: item.travelToNextMin ?? null,
    travelToNextMeters: item.travelToNextMeters ?? null,
    rationale: item.rationale ?? "",
    userNotes: item.userNotes ?? "",
    source: item.source ?? "ai",
    isLocked: Boolean(item.isLocked),
    warnings: item.warnings ?? [],
  };
}

function serializeDay(day) {
  const sortedItems = [...(day.items ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return {
    id: String(day._id),
    dayNumber: day.dayNumber,
    date: day.date,
    theme: day.theme ?? "",
    neighborhood: day.neighborhood ?? "",
    region: day.region ?? "",
    regionHub: day.regionHub ?? "",
    regionLat: day.regionLat ?? null,
    regionLng: day.regionLng ?? null,
    travelFromPrev: day.travelFromPrev ?? null,
    items: sortedItems.map(serializeItem),
  };
}

export async function serializeTrip(doc) {
  if (!doc) return null;
  const activeShare = await ShareLink.findOne({ tripId: doc._id, isActive: true })
    .sort({ createdAt: -1 })
    .lean();
  const latestRun = await GenerationRun.findOne({ tripId: doc._id })
    .sort({ createdAt: -1 })
    .lean();

  const rawConstraints = doc.constraints ?? {
    withKids: false,
    mobilityFriendly: false,
    dietary: "none",
    travelMode: "walk",
    lodgingArea: "",
    regionBases: {},
    preferredStates: [],
    groupSize: 2,
  };
  const regionBasesObj =
    rawConstraints.regionBases instanceof Map
      ? Object.fromEntries(rawConstraints.regionBases.entries())
      : rawConstraints.regionBases && typeof rawConstraints.regionBases === "object"
      ? { ...rawConstraints.regionBases }
      : {};
  const sortedDays = [...(doc.days ?? [])].sort((a, b) => a.dayNumber - b.dayNumber);
  return {
    id: String(doc._id),
    userId: doc.userId ? String(doc.userId) : null,
    title: doc.title,
    destinationName: doc.destinationName,
    destLat: doc.destLat,
    destLng: doc.destLng,
    startDate: doc.startDate,
    endDate: doc.endDate,
    budgetTier: doc.budgetTier,
    pace: doc.pace,
    interests: doc.interests ?? [],
    constraints: {
      ...rawConstraints,
      regionBases: regionBasesObj,
    },
    status: doc.status,
    dataSource: doc.dataSource,
    curatorSource: doc.curatorSource,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
    days: sortedDays.map(serializeDay),
    activeShareLink: activeShare
      ? {
          id: String(activeShare._id),
          tripId: String(activeShare.tripId),
          token: activeShare.token,
          isActive: activeShare.isActive,
          createdAt: activeShare.createdAt?.toISOString?.() ?? new Date().toISOString(),
        }
      : null,
    latestRun: latestRun
      ? {
          id: String(latestRun._id),
          tripId: String(latestRun.tripId),
          scope: latestRun.scope,
          status: latestRun.status,
          placesProvider: latestRun.placesProvider,
          curatorProvider: latestRun.curatorProvider,
          model: latestRun.model,
          candidateCount: latestRun.candidateCount,
          inputTokens: latestRun.inputTokens,
          outputTokens: latestRun.outputTokens,
          durationMs: latestRun.durationMs,
          conflictCount: latestRun.conflictCount,
          repairTriggered: latestRun.repairTriggered,
          errorMessage: latestRun.errorMessage ?? null,
          createdAt: latestRun.createdAt?.toISOString?.() ?? new Date().toISOString(),
        }
      : null,
  };
}

export function recomputeDayLegs(day, travelMode = "walk", pace = "balanced", preserveStartTimes = false) {
  const items = [...day.items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const firstPaceStart = pace === "relaxed" ? 9 * 60 + 30 : pace === "packed" ? 8 * 60 + 30 : 9 * 60;
  let cursorMin = items.length > 0 ? timeToMinutes(items[0].startTime || "09:00") : firstPaceStart;
  if (!preserveStartTimes && items.length > 0) {
    cursorMin = Math.min(cursorMin, firstPaceStart);
    if (cursorMin < 7 * 60) cursorMin = firstPaceStart;
  }

  for (let i = 0; i < items.length; i++) {
    const curr = items[i];
    const next = items[i + 1];
    curr.position = i;
    const baseWarnings = (curr.warnings ?? []).filter((w) => w.code !== "long_transfer");

    if (next) {
      const leg = estimateTravelLeg(curr.lat, curr.lng, next.lat, next.lng, travelMode);
      curr.travelToNextMin = leg.minutes;
      curr.travelToNextMeters = leg.meters;
      if (leg.minutes >= 30) {
        baseWarnings.push({
          code: "long_transfer",
          severity: "warning",
          message: `Long hop to next stop (~${leg.minutes} min). Consider grouping closer stops.`,
        });
      }
    } else {
      curr.travelToNextMin = null;
      curr.travelToNextMeters = null;
    }

    curr.warnings = baseWarnings;
    if (!preserveStartTimes) {
      curr.startTime = minutesToTime(cursorMin);
      cursorMin = roundToNearest5(cursorMin + curr.durationMin + (curr.travelToNextMin ?? 0) + 10);
    }
  }
  day.items = items;
}

export async function listTripsByUser(userId) {
  if (!userId) return [];
  const docs = await Trip.find({ userId }).sort({ updatedAt: -1 }).limit(50).lean();
  return docs.map((d) => ({
    id: String(d._id),
    title: d.title,
    destinationName: d.destinationName,
    startDate: d.startDate,
    endDate: d.endDate,
    budgetTier: d.budgetTier,
    pace: d.pace,
    dayCount: (d.days ?? []).length,
    stopCount: (d.days ?? []).reduce((s, day) => s + (day.items ?? []).length, 0),
    dataSource: d.dataSource,
    status: d.status,
  }));
}

export async function getTripById(tripId) {
  try {
    const doc = await Trip.findById(tripId).lean();
    return serializeTrip(doc);
  } catch {
    return null;
  }
}

export async function createTripDoc(input, userId = null) {
  const dates = enumerateDates(input.startDate, input.endDate);
  const title =
    input.title?.trim() || `${dates.length}-Day ${input.destinationName.split(",")[0].trim()} Escape`;
  const days = dates.map((date, idx) => ({
    dayNumber: idx + 1,
    date,
    theme: "",
    neighborhood: "",
    items: [],
  }));

  const doc = await Trip.create({
    userId,
    title,
    destinationName: input.destinationName,
    destLat: input.destLat,
    destLng: input.destLng,
    startDate: input.startDate,
    endDate: input.endDate,
    budgetTier: input.budgetTier,
    pace: input.pace,
    interests: input.interests,
    constraints: input.constraints ?? {},
    status: "draft",
    dataSource: "demo",
    curatorSource: "deterministic",
    days,
  });

  return serializeTrip(doc.toObject());
}

export async function getCachedQuery(cacheKey) {
  const row = await PlaceQueryCache.findOne({ cacheKey }).lean();
  if (!row || new Date(row.expiresAt).getTime() < Date.now()) return null;
  return row.payload;
}

export async function setCachedQuery(cacheKey, provider, payload, ttlHours = 12) {
  const expiresAt = new Date(Date.now() + ttlHours * 3_600_000);
  await PlaceQueryCache.findOneAndUpdate(
    { cacheKey },
    { cacheKey, provider, payload, expiresAt },
    { upsert: true }
  );
}

export async function createOrRotateShareLink(tripId, rotate = false) {
  const trip = await Trip.findById(tripId).lean();
  if (!trip) return null;
  if (!rotate) {
    const existing = await ShareLink.findOne({ tripId, isActive: true }).sort({ createdAt: -1 }).lean();
    if (existing) {
      return {
        id: String(existing._id),
        tripId: String(existing.tripId),
        token: existing.token,
        isActive: true,
        createdAt: existing.createdAt?.toISOString?.() ?? new Date().toISOString(),
      };
    }
  }
  await ShareLink.updateMany({ tripId }, { $set: { isActive: false } });
  const token = crypto.randomBytes(16).toString("base64url");
  const created = await ShareLink.create({ tripId, token, isActive: true });
  return {
    id: String(created._id),
    tripId: String(created.tripId),
    token: created.token,
    isActive: true,
    createdAt: created.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

export async function getSharedTripByToken(token) {
  const link = await ShareLink.findOne({ token, isActive: true }).lean();
  if (!link) return null;
  const trip = await getTripById(link.tripId);
  if (!trip) return null;
  return {
    token,
    title: trip.title,
    destinationName: trip.destinationName,
    destLat: trip.destLat,
    destLng: trip.destLng,
    startDate: trip.startDate,
    endDate: trip.endDate,
    budgetTier: trip.budgetTier,
    pace: trip.pace,
    interests: trip.interests,
    dataSource: trip.dataSource,
    days: trip.days.map((d) => ({
      id: d.id,
      dayNumber: d.dayNumber,
      date: d.date,
      theme: d.theme,
      neighborhood: d.neighborhood,
      region: d.region ?? "",
      regionHub: d.regionHub ?? "",
      regionLat: d.regionLat ?? null,
      regionLng: d.regionLng ?? null,
      travelFromPrev: d.travelFromPrev ?? null,
      items: d.items.map(({ userNotes: _strip, ...pub }) => pub),
    })),
  };
}
