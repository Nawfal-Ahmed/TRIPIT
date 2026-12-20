import { Trip } from "../models/Trip.js";
import { GenerationRun } from "../models/Caches.js";
import { getCuratorLLM, getDeterministicFallbackCurator } from "../providers/curator.js";
import { getDemoFallbackProvider, getPlacesProvider } from "../providers/places.js";
import { getCachedQuery, serializeTrip, setCachedQuery } from "../lib/repository.js";
import {
  budgetTargetLevels,
  estimateTravelLeg,
  getDayOfWeek,
  haversineMeters,
  minutesToTime,
  paceStopRange,
  roundToNearest5,
  timeToMinutes,
} from "../lib/utils.js";

function buildSlotPlan(pace, interests, targetStops) {
  const wantsNightlife = (interests || []).includes("nightlife");
  if (pace === "relaxed") return ["breakfast", "activity", "lunch", "activity"].slice(0, targetStops);
  if (pace === "packed") {
    return ["breakfast", "activity", "lunch", "activity", "cafe", "dinner", wantsNightlife ? "nightlife" : "activity"].slice(0, targetStops);
  }
  return ["breakfast", "activity", "lunch", "activity", wantsNightlife ? "nightlife" : "dinner"].slice(0, targetStops);
}

function scoreCandidates(raw, trip) {
  const targetLevels = new Set(budgetTargetLevels(trip.budgetTier));
  const interestSet = new Set(trip.interests || []);
  const seen = new Set();
  const filtered = [];

  for (const c of raw) {
    if (c.businessStatus === "closed_permanently") continue;
    const key = `${c.name.toLowerCase().trim()}_${c.lat.toFixed(3)}_${c.lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (haversineMeters(trip.destLat, trip.destLng, c.lat, c.lng) > 25_000) continue;

    let score = 1;
    if (c.rating != null) score += (c.rating - 3.5) * 1.6;
    if (c.reviewCount != null && c.reviewCount > 1000) score += Math.min(1.2, Math.log10(c.reviewCount) * 0.25);
    score += c.interestTags.filter((t) => interestSet.has(t)).length * 1.4;
    if (c.priceLevel != null) {
      if (targetLevels.has(c.priceLevel)) score += 1.0;
      else score -= Math.min(...Array.from(targetLevels).map((lvl) => Math.abs(lvl - c.priceLevel))) * 0.65;
    }
    if (trip.constraints?.withKids) {
      if (c.familyFriendly === false) score -= 2.5;
      else if (c.interestTags.includes("family")) score += 1.2;
    }
    if (trip.constraints?.mobilityFriendly && c.accessible === false) score -= 2.0;

    filtered.push({ ...c, zone: c.zone || c.neighborhood || "Central", score: Number(score.toFixed(2)) });
  }
  const sorted = filtered.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const sites = sorted.filter((c) => c.slotHints?.includes("activity"));
  const food = sorted.filter((c) => !c.slotHints?.includes("activity"));
  return [...sites.slice(0, 75), ...food.slice(0, 45)];
}

function isFoodOrNightSlot(slot) {
  return slot === "breakfast" || slot === "lunch" || slot === "dinner" || slot === "cafe" || slot === "nightlife";
}

function makeScheduledItemFromCandidate(cand, slotType, startMin, durationMin, rationale, position) {
  return {
    providerPlaceId: cand.providerPlaceId,
    displayName: cand.name,
    lat: cand.lat,
    lng: cand.lng,
    category: cand.category,
    slotType,
    neighborhood: cand.neighborhood ?? null,
    address: cand.address ?? null,
    mapsUrl: cand.mapsUrl ?? null,
    priceLevel: cand.priceLevel ?? null,
    estimatedCostUsd: cand.estimatedCostUsd ?? null,
    rating: cand.rating ?? null,
    position,
    startTime: minutesToTime(startMin),
    durationMin,
    travelToNextMin: null,
    travelToNextMeters: null,
    rationale,
    userNotes: "",
    source: "ai",
    isLocked: false,
    warnings: [],
  };
}

function validateAndScheduleDay(dayMeta, curatedDay, candidateById, usedGlobal, trip, lockedItems, allCandidates = []) {
  const conflicts = [];
  const budgetTargets = new Set(budgetTargetLevels(trip.budgetTier));
  const paceCfg = paceStopRange(trip.pace);
  const scheduled = [];

  for (const l of lockedItems) {
    if (l.providerPlaceId) usedGlobal.add(l.providerPlaceId);
    scheduled.push({
      providerPlaceId: l.providerPlaceId ?? null,
      displayName: l.displayName,
      lat: l.lat,
      lng: l.lng,
      category: l.category,
      slotType: l.slotType,
      neighborhood: l.neighborhood ?? null,
      address: l.address ?? null,
      mapsUrl: l.mapsUrl ?? null,
      priceLevel: l.priceLevel ?? null,
      estimatedCostUsd: l.estimatedCostUsd ?? null,
      rating: l.rating ?? null,
      position: l.position ?? 0,
      startTime: l.startTime,
      durationMin: l.durationMin,
      travelToNextMin: null,
      travelToNextMeters: null,
      rationale: l.rationale ?? "",
      userNotes: l.userNotes ?? "",
      source: l.source ?? "user",
      isLocked: true,
      warnings: (l.warnings ?? []).filter((w) => w.code !== "long_transfer"),
    });
  }

  let cursorMin = paceCfg.startMin;
  for (const stop of curatedDay?.stops ?? []) {
    const cand = candidateById.get(stop.candidateId);
    if (!cand) {
      conflicts.push(`Day ${dayMeta.dayNumber}: invalid candidateId "${stop.candidateId}"`);
      continue;
    }
    if (usedGlobal.has(cand.providerPlaceId)) {
      conflicts.push(`Day ${dayMeta.dayNumber}: duplicate "${cand.name}"`);
      continue;
    }
    usedGlobal.add(cand.providerPlaceId);

    const FOOD_OR_NIGHT_SLOTS = new Set(["breakfast", "lunch", "dinner", "cafe", "nightlife"]);
    let resolvedSlot = stop.slotType;
    const candSlots = cand.slotHints ?? [];
    if (FOOD_OR_NIGHT_SLOTS.has(resolvedSlot) && !candSlots.some((s) => FOOD_OR_NIGHT_SLOTS.has(s))) {
      resolvedSlot = "activity";
    } else if (resolvedSlot === "activity" && candSlots.length > 0 && !candSlots.includes("activity")) {
      resolvedSlot = candSlots[0];
    }

    const warnings = [];
    const prev = scheduled[scheduled.length - 1];
    if (prev && !prev.isLocked) {
      const leg = estimateTravelLeg(prev.lat, prev.lng, cand.lat, cand.lng, trip.constraints?.travelMode ?? "walk");
      cursorMin = roundToNearest5(cursorMin + leg.minutes + 10);
    }

    if (resolvedSlot === "lunch" && cursorMin < 690) cursorMin = 720;
    else if (resolvedSlot === "dinner" && cursorMin < 1080) cursorMin = 1110;
    else if (resolvedSlot === "nightlife" && cursorMin < 1170) cursorMin = 1200;

    if (cand.openingHours?.length) {
      const w = cand.openingHours.find((h) => h.day === dayMeta.dayOfWeek);
      if (!w) {
        const wd = new Date(`${dayMeta.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
        warnings.push({ code: "closed_day", severity: "error", message: `Typically closed on ${wd}s — swap or confirm hours.` });
        conflicts.push(`Day ${dayMeta.dayNumber}: "${cand.name}" closed`);
      } else {
        const openM = timeToMinutes(w.open);
        const closeM = timeToMinutes(w.close);
        if (cursorMin < openM && openM - cursorMin <= 90) cursorMin = openM;
        if (cursorMin + stop.estimatedDurationMin > closeM) {
          warnings.push({ code: "closing_soon", severity: "warning", message: `Listed closing time is ${w.close} — consider shifting earlier.` });
        }
      }
    }

    if (cand.priceLevel != null && !budgetTargets.has(cand.priceLevel) && cand.priceLevel > Math.max(...Array.from(budgetTargets))) {
      warnings.push({ code: "above_budget", severity: "info", message: `Slightly above your ${trip.budgetTier} budget tier.` });
    }

    scheduled.push({
      providerPlaceId: cand.providerPlaceId,
      displayName: cand.name,
      lat: cand.lat,
      lng: cand.lng,
      category: cand.category,
      slotType: resolvedSlot,
      neighborhood: cand.neighborhood ?? null,
      address: cand.address ?? null,
      mapsUrl: cand.mapsUrl ?? null,
      priceLevel: cand.priceLevel ?? null,
      estimatedCostUsd: cand.estimatedCostUsd ?? null,
      rating: cand.rating ?? null,
      position: scheduled.length,
      startTime: minutesToTime(cursorMin),
      durationMin: stop.estimatedDurationMin,
      travelToNextMin: null,
      travelToNextMeters: null,
      rationale: stop.rationale,
      userNotes: "",
      source: "ai",
      isLocked: false,
      warnings,
    });
    cursorMin = roundToNearest5(cursorMin + stop.estimatedDurationMin);
  }

  // Deterministic backfill so NO day is ever empty or missing visiting sites
  const usedToday = new Set(scheduled.map((s) => s.providerPlaceId).filter(Boolean));
  const pickNearest = (pool) => {
    if (pool.length === 0) return null;
    const anchor = scheduled[scheduled.length - 1];
    if (!anchor) return pool[0];
    return [...pool].sort((a, b) => {
      const da = haversineMeters(anchor.lat, anchor.lng, a.lat, a.lng) / 1000 - (a.score ?? 0) * 0.6;
      const db = haversineMeters(anchor.lat, anchor.lng, b.lat, b.lng) / 1000 - (b.score ?? 0) * 0.6;
      return da - db;
    })[0];
  };

  let siteCount = scheduled.filter((s) => !isFoodOrNightSlot(s.slotType)).length;
  const minSites = Math.min(2, Math.max(1, dayMeta.targetStops || 2));
  while (siteCount < minSites) {
    let sitePool = allCandidates.filter((c) => !usedGlobal.has(c.providerPlaceId) && c.slotHints?.includes("activity"));
    if (sitePool.length === 0) {
      sitePool = allCandidates.filter((c) => !usedToday.has(c.providerPlaceId) && c.slotHints?.includes("activity"));
    }
    if (sitePool.length === 0) break;
    const cand = pickNearest(sitePool);
    if (!cand) break;
    usedGlobal.add(cand.providerPlaceId);
    usedToday.add(cand.providerPlaceId);
    if (scheduled.length > 0) cursorMin = roundToNearest5(cursorMin + 20);
    if (cursorMin > 1140) cursorMin = 630 + siteCount * 120;
    const rationale = cand.description
      ? cand.description.slice(0, 220)
      : `Top-rated ${cand.category.replace(/_/g, " ")} in ${cand.neighborhood || trip.destinationName.split(",")[0]} added to complete Day ${dayMeta.dayNumber}.`;
    scheduled.push(makeScheduledItemFromCandidate(cand, "activity", cursorMin, cand.typicalDurationMin || 75, rationale, scheduled.length));
    cursorMin = roundToNearest5(cursorMin + (cand.typicalDurationMin || 75));
    siteCount += 1;
  }

  // Ensure day has at least one meal spot if unused food candidates are available
  const targetTotal = Math.max(3, dayMeta.targetStops || paceCfg.target);
  while (scheduled.length < targetTotal) {
    const hasMeal = scheduled.some((s) => isFoodOrNightSlot(s.slotType));
    const preferFood = !hasMeal;
    let pool = allCandidates.filter(
      (c) => !usedGlobal.has(c.providerPlaceId) && (preferFood ? !c.slotHints?.includes("activity") : true)
    );
    if (pool.length === 0 && preferFood) {
      pool = allCandidates.filter((c) => !usedGlobal.has(c.providerPlaceId));
    }
    if (pool.length === 0) break;
    const cand = pickNearest(pool);
    if (!cand) break;
    usedGlobal.add(cand.providerPlaceId);
    usedToday.add(cand.providerPlaceId);
    const slotType = cand.slotHints?.includes("activity")
      ? "activity"
      : cand.slotHints?.includes("lunch")
      ? "lunch"
      : cand.slotHints?.includes("cafe")
      ? "cafe"
      : cand.slotHints?.[0] || "activity";
    let startMin = scheduled.length > 0 ? roundToNearest5(cursorMin + 15) : paceCfg.startMin;
    if (slotType === "lunch" && startMin < 690) startMin = 720;
    else if (slotType === "dinner" && startMin < 1080) startMin = 1110;
    if (startMin > 1230) startMin = 750;
    const rationale = cand.description
      ? cand.description.slice(0, 220)
      : `Well-located ${cand.category.replace(/_/g, " ")} in ${cand.neighborhood || trip.destinationName.split(",")[0]} to round out Day ${dayMeta.dayNumber}.`;
    scheduled.push(makeScheduledItemFromCandidate(cand, slotType, startMin, cand.typicalDurationMin || 70, rationale, scheduled.length));
    cursorMin = roundToNearest5(startMin + (cand.typicalDurationMin || 70));
  }

  scheduled.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  for (let i = 0; i < scheduled.length; i++) {
    scheduled[i].position = i;
    const next = scheduled[i + 1];
    if (next) {
      const leg = estimateTravelLeg(scheduled[i].lat, scheduled[i].lng, next.lat, next.lng, trip.constraints?.travelMode ?? "walk");
      scheduled[i].travelToNextMin = leg.minutes;
      scheduled[i].travelToNextMeters = leg.meters;
      if (leg.minutes >= 30) {
        scheduled[i].warnings.push({
          code: "long_transfer",
          severity: "warning",
          message: `Long hop to next stop (~${leg.minutes} min). Consider grouping closer stops.`,
        });
      }
    }
  }

  return {
    items: scheduled,
    conflicts,
    conflictCount: scheduled.reduce((sum, item) => sum + item.warnings.filter((w) => w.severity !== "info").length, 0),
  };
}

export async function runCurationPipeline(tripId, { targetDayId, onProgress } = {}) {
  const startedAt = Date.now();
  const emit = onProgress ?? (() => {});
  const tripDoc = await Trip.findById(tripId);
  if (!tripDoc) throw new Error("Trip not found");

  const scope = targetDayId ? "day" : "full";
  const targetDays = targetDayId
    ? tripDoc.days.filter((d) => String(d._id) === String(targetDayId))
    : tripDoc.days;
  if (targetDays.length === 0) throw new Error("Target day not found");

  tripDoc.status = "generating";
  await tripDoc.save();

  try {
    emit({ stage: "normalize", message: "Building your day-by-day skeleton", detail: `${targetDays.length} day${targetDays.length > 1 ? "s" : ""} · ${tripDoc.pace} pace`, progress: 12 });

    const paceCfg = paceStopRange(tripDoc.pace);
    const lockedByDay = new Map();
    const excludedPlaceIds = new Set();

    for (const day of tripDoc.days) {
      const dId = String(day._id);
      if (targetDayId && dId !== String(targetDayId)) {
        for (const item of day.items) if (item.providerPlaceId) excludedPlaceIds.add(item.providerPlaceId);
      } else {
        const locked = day.items.filter((i) => i.isLocked);
        lockedByDay.set(dId, locked);
        for (const l of locked) if (l.providerPlaceId) excludedPlaceIds.add(l.providerPlaceId);
      }
    }

    const daySkeletons = targetDays.map((d) => {
      const locked = lockedByDay.get(String(d._id)) ?? [];
      const remaining = Math.max(1, paceCfg.target - locked.length);
      return {
        dayNumber: d.dayNumber,
        date: d.date,
        dayOfWeek: getDayOfWeek(d.date),
        targetStops: remaining,
        startMin: paceCfg.startMin,
        slotPlan: buildSlotPlan(tripDoc.pace, tripDoc.interests, remaining),
        lockedStops: locked.map((l) => ({ displayName: l.displayName, lat: l.lat, lng: l.lng, slotType: l.slotType, startTime: l.startTime, durationMin: l.durationMin, providerPlaceId: l.providerPlaceId })),
      };
    });

    const placesProvider = getPlacesProvider();
    emit({ stage: "retrieve", message: "Finding real places & checking availability", detail: `Provider: ${placesProvider.name === "demo" ? "Curated Demo Catalog" : placesProvider.name}`, progress: 30 });

    const cacheKey = `v4:${placesProvider.name}:${tripDoc.destLat.toFixed(2)}:${tripDoc.destLng.toFixed(2)}:${tripDoc.budgetTier}:${[...tripDoc.interests].sort().join(",")}`;
    let rawCandidates = await getCachedQuery(cacheKey);
    let activePlacesProvider = placesProvider.name;

    if (!rawCandidates?.length) {
      try {
        rawCandidates = await placesProvider.fetchCandidates({
          destinationName: tripDoc.destinationName,
          lat: tripDoc.destLat,
          lng: tripDoc.destLng,
          interests: tripDoc.interests,
          budgetTier: tripDoc.budgetTier,
          dayCount: tripDoc.days.length,
        });
      } catch (err) {
        console.warn("Primary places provider failed, using demo catalog:", err.message);
        const fallback = getDemoFallbackProvider();
        rawCandidates = await fallback.fetchCandidates({
          destinationName: tripDoc.destinationName,
          lat: tripDoc.destLat,
          lng: tripDoc.destLng,
          interests: tripDoc.interests,
          budgetTier: tripDoc.budgetTier,
          dayCount: tripDoc.days.length,
        });
        activePlacesProvider = fallback.name;
      }
      await setCachedQuery(cacheKey, activePlacesProvider, rawCandidates, 12);
    }

    emit({ stage: "filter", message: "Filtering, deduplicating & clustering neighborhoods", detail: `Scored ${rawCandidates.length} real venues`, progress: 50 });
    const scoredCandidates = scoreCandidates(rawCandidates, tripDoc);
    const candidateById = new Map(scoredCandidates.map((c) => [c.candidateId, c]));

    const primaryCurator = getCuratorLLM();
    emit({ stage: "curate", message: "Curating day-by-day sequence & pacing", detail: `Curator: ${primaryCurator.name === "deterministic" ? "Geo-Cluster Curator" : `${primaryCurator.name} (${primaryCurator.model})`}`, progress: 70 });

    const promptCtx = {
      destinationName: tripDoc.destinationName,
      budgetTier: tripDoc.budgetTier,
      pace: tripDoc.pace,
      interests: tripDoc.interests,
      constraints: tripDoc.constraints?.toObject?.() ?? tripDoc.constraints,
      days: daySkeletons,
      candidates: scoredCandidates,
      excludedPlaceIds,
    };

    let curationResult;
    try {
      curationResult = await primaryCurator.curate(promptCtx);
    } catch (err) {
      console.warn("Primary curator failed, falling back to deterministic:", err.message);
      curationResult = await getDeterministicFallbackCurator().curate(promptCtx);
    }

    emit({ stage: "validate", message: "Verifying place IDs, opening hours & travel legs", detail: "Ensuring every stop is grounded and reachable", progress: 88 });

    const baseUsedGlobal = new Set(
      targetDayId
        ? tripDoc.days
            .filter((d) => String(d._id) !== String(targetDayId))
            .flatMap((d) => d.items.map((i) => i.providerPlaceId).filter(Boolean))
        : []
    );

    const runValidation = (output) => {
      const localUsed = new Set(baseUsedGlobal);
      const allConflicts = [];
      let totalConflictCount = 0;
      const updates = targetDays.map((day) => {
        const curatedDay = output.days.find((d) => d.dayNumber === day.dayNumber) ?? null;
        const res = validateAndScheduleDay(
          { id: String(day._id), dayNumber: day.dayNumber, date: day.date, dayOfWeek: getDayOfWeek(day.date), targetStops: paceCfg.target },
          curatedDay,
          candidateById,
          localUsed,
          tripDoc,
          lockedByDay.get(String(day._id)) ?? [],
          scoredCandidates
        );
        allConflicts.push(...res.conflicts);
        totalConflictCount += res.conflictCount;
        const fallbackNeighborhood = res.items[0]?.neighborhood || tripDoc.destinationName.split(",")[0];
        return {
          dayId: String(day._id),
          theme: curatedDay?.theme || `${fallbackNeighborhood} Highlights`,
          neighborhood: curatedDay?.neighborhood || fallbackNeighborhood,
          items: res.items,
        };
      });
      return { updates, allConflicts, totalConflictCount };
    };

    let validation = runValidation(curationResult.output);
    let repairTriggered = false;
    if (validation.allConflicts.length > 0 && curationResult.provider !== "deterministic") {
      repairTriggered = true;
      try {
        const repaired = await primaryCurator.curate({ ...promptCtx, repairFeedback: validation.allConflicts });
        const repVal = runValidation(repaired.output);
        if (repVal.allConflicts.length <= validation.allConflicts.length) {
          curationResult = {
            ...repaired,
            inputTokens: curationResult.inputTokens + repaired.inputTokens,
            outputTokens: curationResult.outputTokens + repaired.outputTokens,
          };
          validation = repVal;
        }
      } catch (err) {
        console.warn("Repair pass failed:", err.message);
      }
    }

    for (const upd of validation.updates) {
      const daySub = tripDoc.days.id(upd.dayId);
      if (daySub) {
        daySub.theme = upd.theme;
        daySub.neighborhood = upd.neighborhood;
        daySub.items = upd.items;
      }
    }

    if (scope === "full" && tripDoc.title.startsWith(`${tripDoc.days.length}-Day`) && curationResult.output.title) {
      tripDoc.title = curationResult.output.title;
    }
    tripDoc.status = "ready";
    tripDoc.dataSource = activePlacesProvider;
    tripDoc.curatorSource = curationResult.provider;
    await tripDoc.save();

    const durationMs = Date.now() - startedAt;
    await GenerationRun.create({
      tripId: tripDoc._id,
      scope,
      status: "succeeded",
      placesProvider: activePlacesProvider,
      curatorProvider: curationResult.provider,
      model: curationResult.model,
      candidateCount: scoredCandidates.length,
      inputTokens: curationResult.inputTokens,
      outputTokens: curationResult.outputTokens,
      durationMs,
      conflictCount: validation.totalConflictCount,
      repairTriggered,
    });

    const serialized = await serializeTrip(tripDoc.toObject());
    emit({ stage: "done", message: "Itinerary ready", detail: `${scoredCandidates.length} venues screened in ${(durationMs / 1000).toFixed(1)}s`, progress: 100, trip: serialized });
    return serialized;
  } catch (err) {
    tripDoc.status = "error";
    await tripDoc.save();
    await GenerationRun.create({
      tripId: tripDoc._id,
      scope,
      status: "failed",
      placesProvider: getPlacesProvider().name,
      curatorProvider: getCuratorLLM().name,
      model: getCuratorLLM().model,
      durationMs: Date.now() - startedAt,
      errorMessage: err.message,
    });
    emit({ stage: "error", message: "Could not finish generating itinerary", error: err.message, progress: 100 });
    throw err;
  }
}

export async function getSwapAlternatives(tripId, itemId, limit = 8) {
  const tripDoc = await Trip.findById(tripId).lean();
  if (!tripDoc) return [];
  const allItems = tripDoc.days.flatMap((d) => d.items);
  const target = allItems.find((i) => String(i._id) === String(itemId));
  if (!target) return [];

  const usedIds = new Set(allItems.map((i) => i.providerPlaceId).filter(Boolean));
  const placesProvider = getPlacesProvider();
  const cacheKey = `v4:${placesProvider.name}:${tripDoc.destLat.toFixed(2)}:${tripDoc.destLng.toFixed(2)}:${tripDoc.budgetTier}:${[...tripDoc.interests].sort().join(",")}`;
  let pool = await getCachedQuery(cacheKey);
  if (!pool?.length) {
    pool = await placesProvider.fetchCandidates({
      destinationName: tripDoc.destinationName,
      lat: tripDoc.destLat,
      lng: tripDoc.destLng,
      interests: tripDoc.interests,
      budgetTier: tripDoc.budgetTier,
      dayCount: tripDoc.days.length,
    });
  }

  return pool
    .filter((c) => !usedIds.has(c.providerPlaceId))
    .map((c) => ({ ...c, distanceMeters: haversineMeters(target.lat, target.lng, c.lat, c.lng) }))
    .sort((a, b) => {
      const slotA = a.slotHints.includes(target.slotType) ? -1200 : 0;
      const slotB = b.slotHints.includes(target.slotType) ? -1200 : 0;
      const catA = a.category === target.category ? -800 : 0;
      const catB = b.category === target.category ? -800 : 0;
      return a.distanceMeters + slotA + catA - (b.distanceMeters + slotB + catB);
    })
    .slice(0, limit);
}
