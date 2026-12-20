import { Trip } from "../models/Trip.js";
import { GenerationRun } from "../models/Caches.js";
import { getCuratorLLM, getDeterministicFallbackCurator } from "../providers/curator.js";
import { getDemoFallbackProvider, getPlacesProvider } from "../providers/places.js";
import { getCachedQuery, serializeTrip, setCachedQuery } from "../lib/repository.js";
import {
  allocateDaysToRegions,
  extractCountryFromDestination,
  orderRegionsLogically,
  resolveRegionLocation,
} from "../lib/region-planner.js";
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

function scoreCandidates(raw, trip, centerLat = trip.destLat, centerLng = trip.destLng, regionMeta = null, maxSites = 75, maxFood = 45) {
  const targetLevels = new Set(budgetTargetLevels(trip.budgetTier));
  const interestSet = new Set(trip.interests || []);
  const seen = new Set();
  const filtered = [];

  for (const c of raw) {
    if (c.businessStatus === "closed_permanently") continue;
    const key = `${c.name.toLowerCase().trim()}_${c.lat.toFixed(3)}_${c.lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (haversineMeters(centerLat, centerLng, c.lat, c.lng) > 35_000) continue;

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

    filtered.push({
      ...c,
      region: regionMeta?.name ?? c.region ?? "",
      regionHub: regionMeta?.hubCity ?? c.regionHub ?? c.neighborhood ?? "",
      zone: c.zone || c.neighborhood || regionMeta?.hubCity || "Central",
      score: Number(score.toFixed(2)),
    });
  }
  const sorted = filtered.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const sites = sorted.filter((c) => c.slotHints?.includes("activity"));
  const food = sorted.filter((c) => !c.slotHints?.includes("activity"));
  return [...sites.slice(0, maxSites), ...food.slice(0, maxFood)];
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

  const dayRegion = dayMeta.region || "";
  const regionalCandidates = dayRegion
    ? allCandidates.filter((c) => c.region === dayRegion)
    : allCandidates;
  const fallbackPool = regionalCandidates.length > 0 ? regionalCandidates : allCandidates;

  let cursorMin = paceCfg.startMin;
  if (dayMeta.travelFromPrev?.durationMin != null) {
    if (dayMeta.travelFromPrev.durationMin >= 180) cursorMin = Math.max(cursorMin, 720); // 12:00 PM
    else if (dayMeta.travelFromPrev.durationMin >= 90) cursorMin = Math.max(cursorMin, 660); // 11:00 AM
    else cursorMin = Math.max(cursorMin, 630); // 10:30 AM
  }
  for (const stop of curatedDay?.stops ?? []) {
    const cand = candidateById.get(stop.candidateId);
    if (!cand) {
      conflicts.push(`Day ${dayMeta.dayNumber}: invalid candidateId "${stop.candidateId}"`);
      continue;
    }
    if (dayRegion && cand.region && cand.region !== dayRegion) {
      conflicts.push(`Day ${dayMeta.dayNumber}: "${cand.name}" is in ${cand.region}, expected ${dayRegion}`);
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
    let sitePool = fallbackPool.filter((c) => !usedGlobal.has(c.providerPlaceId) && c.slotHints?.includes("activity"));
    if (sitePool.length === 0) {
      sitePool = fallbackPool.filter((c) => !usedToday.has(c.providerPlaceId) && c.slotHints?.includes("activity"));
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
      : `Top-rated ${cand.category.replace(/_/g, " ")} in ${cand.neighborhood || dayMeta.regionHub || dayRegion || trip.destinationName.split(",")[0]} added to complete Day ${dayMeta.dayNumber}.`;
    scheduled.push(makeScheduledItemFromCandidate(cand, "activity", cursorMin, cand.typicalDurationMin || 75, rationale, scheduled.length));
    cursorMin = roundToNearest5(cursorMin + (cand.typicalDurationMin || 75));
    siteCount += 1;
  }

  // Ensure day has at least one meal spot if unused food candidates are available
  const targetTotal = Math.max(3, dayMeta.targetStops || paceCfg.target);
  while (scheduled.length < targetTotal) {
    const hasMeal = scheduled.some((s) => isFoodOrNightSlot(s.slotType));
    const preferFood = !hasMeal;
    let pool = fallbackPool.filter(
      (c) => !usedGlobal.has(c.providerPlaceId) && (preferFood ? !c.slotHints?.includes("activity") : true)
    );
    if (pool.length === 0 && preferFood) {
      pool = fallbackPool.filter((c) => !usedGlobal.has(c.providerPlaceId));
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
      : `Well-located ${cand.category.replace(/_/g, " ")} in ${cand.neighborhood || dayMeta.regionHub || dayRegion || trip.destinationName.split(",")[0]} to round out Day ${dayMeta.dayNumber}.`;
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
    const country = extractCountryFromDestination(tripDoc.destinationName);
    const preferredStates = (tripDoc.constraints?.preferredStates ?? []).filter(Boolean);
    const dayRegionMap = new Map(); // dayId -> { region, regionDayIndex, travelFromPrev }
    let orderedRegionRoute = [];

    if (scope === "full") {
      emit({ stage: "normalize", message: "Resolving regions & optimizing travel route", detail: preferredStates.length > 1 ? `Ordering ${preferredStates.length} regions logically` : `${targetDays.length} day${targetDays.length > 1 ? "s" : ""} · ${tripDoc.pace} pace`, progress: 12 });

      const resolvedList = [];
      for (const stName of preferredStates) {
        const meta = await resolveRegionLocation(country, stName);
        if (meta) resolvedList.push(meta);
      }

      if (resolvedList.length === 0) {
        resolvedList.push({
          name: tripDoc.destinationName.split(",")[0].trim(),
          hubCity: tripDoc.destinationName.split(",")[0].trim(),
          lat: tripDoc.destLat,
          lng: tripDoc.destLng,
        });
      }

      const ordered = orderRegionsLogically(resolvedList);
      const { assignments, activeRegions } = allocateDaysToRegions(ordered, tripDoc.days.length);
      orderedRegionRoute = activeRegions;

      // Update trip root destination/coords to match the real resolved route (fixes stale preset defaults)
      if (activeRegions.length > 0) {
        const first = activeRegions[0];
        tripDoc.destLat = first.lat;
        tripDoc.destLng = first.lng;
        if (country && preferredStates.length > 0) {
          const regionLabel =
            activeRegions.length === 1
              ? activeRegions[0].name
              : activeRegions.length === 2
              ? `${activeRegions[0].name} & ${activeRegions[1].name}`
              : `${activeRegions[0].name} to ${activeRegions[activeRegions.length - 1].name}`;
          tripDoc.destinationName = regionLabel.toLowerCase() === country.toLowerCase() ? country : `${regionLabel}, ${country}`;
          tripDoc.constraints = {
            ...(tripDoc.constraints?.toObject?.() ?? tripDoc.constraints ?? {}),
            preferredStates: ordered.map((r) => r.name),
          };
        }
      }

      for (const day of tripDoc.days) {
        const a = assignments.find((x) => x.dayNumber === day.dayNumber);
        if (!a) continue;
        dayRegionMap.set(String(day._id), {
          region: a.region,
          regionDayIndex: a.regionDayIndex,
          travelFromPrev: a.travelFromPrev,
        });
        day.region = a.region.name;
        day.regionHub = a.region.hubCity || a.region.name;
        day.regionLat = a.region.lat;
        day.regionLng = a.region.lng;
        day.travelFromPrev = a.travelFromPrev ?? null;
      }
    } else {
      emit({ stage: "normalize", message: "Building your day-by-day skeleton", detail: `${targetDays.length} day · ${tripDoc.pace} pace`, progress: 12 });
      for (const day of targetDays) {
        let regMeta = null;
        if (day.region && day.regionLat != null && day.regionLng != null) {
          regMeta = { name: day.region, hubCity: day.regionHub || day.region, lat: day.regionLat, lng: day.regionLng };
        } else if (day.region || preferredStates[0]) {
          regMeta = await resolveRegionLocation(country, day.region || preferredStates[0]);
        }
        if (!regMeta) {
          regMeta = { name: tripDoc.destinationName.split(",")[0].trim(), hubCity: tripDoc.destinationName.split(",")[0].trim(), lat: tripDoc.destLat, lng: tripDoc.destLng };
        }
        dayRegionMap.set(String(day._id), {
          region: regMeta,
          regionDayIndex: day.dayNumber,
          travelFromPrev: day.travelFromPrev ?? null,
        });
        orderedRegionRoute = [regMeta];
      }
    }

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
      const meta = dayRegionMap.get(String(d._id));
      const locked = lockedByDay.get(String(d._id)) ?? [];
      const travelPenalty = meta?.travelFromPrev?.durationMin >= 180 ? 1 : 0;
      const remaining = Math.max(2, paceCfg.target - travelPenalty - locked.length);
      return {
        dayNumber: d.dayNumber,
        date: d.date,
        dayOfWeek: getDayOfWeek(d.date),
        region: meta?.region?.name ?? "",
        regionHub: meta?.region?.hubCity ?? "",
        regionDayIndex: meta?.regionDayIndex ?? d.dayNumber,
        travelFromPrev: meta?.travelFromPrev ?? null,
        targetStops: remaining,
        startMin: meta?.travelFromPrev?.durationMin >= 180 ? 720 : meta?.travelFromPrev?.durationMin >= 90 ? 660 : paceCfg.startMin,
        slotPlan: buildSlotPlan(tripDoc.pace, tripDoc.interests, remaining),
        lockedStops: locked.map((l) => ({ displayName: l.displayName, lat: l.lat, lng: l.lng, slotType: l.slotType, startTime: l.startTime, durationMin: l.durationMin, providerPlaceId: l.providerPlaceId })),
      };
    });

    const placesProvider = getPlacesProvider();
    const routeLabel = orderedRegionRoute.map((r) => r.name).join(" → ");
    emit({
      stage: "retrieve",
      message: orderedRegionRoute.length > 1 ? `Finding real places across ${orderedRegionRoute.length} regions` : `Finding real places in ${orderedRegionRoute[0]?.name || tripDoc.destinationName}`,
      detail: orderedRegionRoute.length > 1 ? `Route: ${routeLabel}` : `Provider: ${placesProvider.name === "demo" ? "Curated Demo Catalog" : placesProvider.name}`,
      progress: 30,
    });

    const uniqueRegions = [];
    for (const d of targetDays) {
      const r = dayRegionMap.get(String(d._id))?.region;
      if (r && !uniqueRegions.some((u) => u.name.toLowerCase() === r.name.toLowerCase())) uniqueRegions.push(r);
    }

    let activePlacesProvider = placesProvider.name;
    let totalRawCount = 0;
    const perRegionMaxSites = uniqueRegions.length > 1 ? Math.max(18, Math.floor(75 / uniqueRegions.length)) : 75;
    const perRegionMaxFood = uniqueRegions.length > 1 ? Math.max(12, Math.floor(45 / uniqueRegions.length)) : 45;

    const fetchedByRegion = await Promise.all(
      uniqueRegions.map(async (reg) => {
        const regDays = targetDays.filter((d) => dayRegionMap.get(String(d._id))?.region?.name === reg.name).length;
        const regDestName = `${reg.hubCity || reg.name}, ${country || reg.name}`;
        const cacheKey = `v5:${placesProvider.name}:${reg.lat.toFixed(2)}:${reg.lng.toFixed(2)}:${tripDoc.budgetTier}:${[...tripDoc.interests].sort().join(",")}`;
        let raw = await getCachedQuery(cacheKey);
        let providerUsed = placesProvider.name;

        if (!raw?.length) {
          try {
            raw = await placesProvider.fetchCandidates({
              destinationName: regDestName,
              lat: reg.lat,
              lng: reg.lng,
              interests: tripDoc.interests,
              budgetTier: tripDoc.budgetTier,
              dayCount: Math.max(1, regDays),
            });
          } catch (err) {
            console.warn(`Primary places provider failed for ${reg.name}:`, err.message);
            const fallback = getDemoFallbackProvider();
            raw = await fallback.fetchCandidates({
              destinationName: regDestName,
              lat: reg.lat,
              lng: reg.lng,
              interests: tripDoc.interests,
              budgetTier: tripDoc.budgetTier,
              dayCount: Math.max(1, regDays),
            });
            providerUsed = fallback.name;
          }
          if (raw?.length) await setCachedQuery(cacheKey, providerUsed, raw, 12);
        }
        return { reg, raw: raw ?? [], providerUsed };
      })
    );

    const scoredCandidates = [];
    let globalCandIdx = 1;
    for (const { reg, raw, providerUsed } of fetchedByRegion) {
      if (providerUsed === "demo") activePlacesProvider = "demo";
      totalRawCount += raw.length;
      const scored = scoreCandidates(raw, tripDoc, reg.lat, reg.lng, reg, perRegionMaxSites, perRegionMaxFood);
      for (const c of scored) {
        scoredCandidates.push({
          ...c,
          candidateId: `cand_${String(globalCandIdx++).padStart(3, "0")}`,
        });
      }
    }

    emit({ stage: "filter", message: "Filtering, deduplicating & clustering neighborhoods", detail: `Scored ${totalRawCount} real venues across ${uniqueRegions.length} region${uniqueRegions.length > 1 ? "s" : ""}`, progress: 50 });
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
        const meta = dayRegionMap.get(String(day._id));
        const curatedDay = output.days.find((d) => d.dayNumber === day.dayNumber) ?? null;
        const targetStopsForDay = Math.max(2, paceCfg.target - (meta?.travelFromPrev?.durationMin >= 180 ? 1 : 0));
        const res = validateAndScheduleDay(
          {
            id: String(day._id),
            dayNumber: day.dayNumber,
            date: day.date,
            dayOfWeek: getDayOfWeek(day.date),
            targetStops: targetStopsForDay,
            region: meta?.region?.name ?? "",
            regionHub: meta?.region?.hubCity ?? "",
            travelFromPrev: meta?.travelFromPrev ?? null,
          },
          curatedDay,
          candidateById,
          localUsed,
          tripDoc,
          lockedByDay.get(String(day._id)) ?? [],
          scoredCandidates
        );
        allConflicts.push(...res.conflicts);
        totalConflictCount += res.conflictCount;
        const fallbackNeighborhood = res.items[0]?.neighborhood || meta?.region?.hubCity || meta?.region?.name || tripDoc.destinationName.split(",")[0];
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
  const owningDay = tripDoc.days.find((d) => d.items.some((i) => String(i._id) === String(itemId)));
  const allItems = tripDoc.days.flatMap((d) => d.items);
  const target = allItems.find((i) => String(i._id) === String(itemId));
  if (!target) return [];

  const centerLat = owningDay?.regionLat ?? tripDoc.destLat;
  const centerLng = owningDay?.regionLng ?? tripDoc.destLng;
  const country = extractCountryFromDestination(tripDoc.destinationName);
  const regionDest = owningDay?.regionHub || owningDay?.region
    ? `${owningDay.regionHub || owningDay.region}, ${country}`
    : tripDoc.destinationName;

  const usedIds = new Set(allItems.map((i) => i.providerPlaceId).filter(Boolean));
  const placesProvider = getPlacesProvider();
  const cacheKey = `v5:${placesProvider.name}:${centerLat.toFixed(2)}:${centerLng.toFixed(2)}:${tripDoc.budgetTier}:${[...tripDoc.interests].sort().join(",")}`;
  let pool = await getCachedQuery(cacheKey);
  if (!pool?.length) {
    pool = await placesProvider.fetchCandidates({
      destinationName: regionDest,
      lat: centerLat,
      lng: centerLng,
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
