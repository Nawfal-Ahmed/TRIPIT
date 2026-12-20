import { findLocalRegionMeta, getCountryCode } from "./regions.js";
import { getCachedQuery, setCachedQuery } from "./repository.js";
import { haversineMeters } from "./utils.js";

const USER_AGENT = "TRIPIT-TripPlanner/1.0 (+https://tripit-eight.vercel.app)";

export function extractCountryFromDestination(destinationName = "") {
  const parts = String(destinationName)
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 1];
  return parts[0] || "";
}

async function geocodeWithGeoapify(country, regionName) {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return null;
  const cc = getCountryCode(country);
  const text = cc ? regionName : `${regionName}, ${country}`;
  const params = new URLSearchParams({ text, format: "json", limit: "3", apiKey });
  if (cc) params.set("filter", `countrycode:${cc}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`https://api.geoapify.com/v1/geocode/search?${params.toString()}`, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const hit = data.results?.[0];
    if (!hit || hit.lat == null || hit.lon == null) return null;
    const hub = hit.city || hit.county || hit.state_district || hit.name || regionName;
    return {
      name: regionName,
      hubCity: hub,
      lat: Number(hit.lat),
      lng: Number(hit.lon),
      type: hit.result_type || "region",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function geocodeWithNominatim(country, regionName) {
  const cc = getCountryCode(country);
  const params = new URLSearchParams({
    q: cc ? regionName : `${regionName}, ${country}`,
    format: "json",
    addressdetails: "1",
    limit: "3",
    "accept-language": "en",
  });
  if (cc) params.set("countrycodes", cc);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = rows?.[0];
    if (!row || row.lat == null || row.lon == null) return null;
    const addr = row.address ?? {};
    const hub = addr.city || addr.town || addr.state_district || row.name || regionName;
    return {
      name: regionName,
      hubCity: hub,
      lat: Number(row.lat),
      lng: Number(row.lon),
      type: row.type || "region",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveRegionLocation(country, regionName) {
  const cleanName = String(regionName || "").trim();
  if (!cleanName) return null;

  // 1. Curated local catalog with hub cities (instant & always accurate)
  const local = findLocalRegionMeta(country, cleanName);
  if (local) return local;

  // 2. Cached geocoding lookup
  const cacheKey = `region_geo_v1:${String(country || "").toLowerCase()}:${cleanName.toLowerCase()}`;
  const cached = await getCachedQuery(cacheKey);
  if (cached?.lat != null && cached?.lng != null) return cached;

  // 3. Live Geoapify / Nominatim fallback for any region worldwide
  const live = (await geocodeWithGeoapify(country, cleanName)) || (await geocodeWithNominatim(country, cleanName));
  if (live) {
    await setCachedQuery(cacheKey, "geocoder", live, 24 * 30);
    return live;
  }
  return null;
}

export function formatDurationLabel(minutes) {
  const m = Math.max(1, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

export function estimateInterRegionTravel(fromRegion, toRegion) {
  const straightMeters = haversineMeters(fromRegion.lat, fromRegion.lng, toRegion.lat, toRegion.lng);
  const straightKm = straightMeters / 1000;
  const distanceKm = Math.max(1, Math.round(straightKm * 1.25));
  const fromHub = fromRegion.hubCity || fromRegion.name;
  const toHub = toRegion.hubCity || toRegion.name;

  let mode;
  let durationMin;
  let advice;

  if (straightKm <= 120) {
    mode = "drive";
    durationMin = Math.max(30, Math.round((distanceKm / 50) * 60));
    advice = "Easy road transfer — morning drive recommended before sightseeing.";
  } else if (straightKm <= 350) {
    mode = "train";
    durationMin = Math.round((distanceKm / 65) * 60);
    advice = "Intercity train or private cab recommended — allow buffer for station/road traffic.";
  } else if (straightKm <= 650) {
    mode = "train";
    durationMin = Math.round((distanceKm / 72) * 60);
    advice = "Express train or short domestic flight recommended — plan a lighter sightseeing start.";
  } else {
    mode = "flight";
    // Includes ~90 min airport buffer + ~750 km/h cruise
    durationMin = Math.round(90 + (straightKm / 750) * 60);
    advice = "Long-distance jump across states — book a domestic flight (incl. airport buffer) and start exploring after arrival.";
  }

  const modeText = mode === "flight" ? "domestic flight" : mode === "train" ? "train / road transfer" : "drive";
  const durationLabel = formatDurationLabel(durationMin);

  return {
    fromName: fromRegion.name,
    fromHub,
    toName: toRegion.name,
    toHub,
    distanceKm,
    mode,
    durationMin,
    durationLabel,
    summary: `Travel from ${fromRegion.name} (${fromHub}) to ${toRegion.name} (${toHub}) · ~${distanceKm.toLocaleString("en-US")} km · ~${durationLabel} ${modeText}`,
    advice,
  };
}

/**
 * Finds the shortest open Hamiltonian path across selected regions so
 * multi-state itineraries move logically (e.g. North -> West -> South) instead of zigzagging.
 */
export function orderRegionsLogically(regions) {
  if (!regions || regions.length <= 2) return regions ? [...regions] : [];

  // Deduplicate regions that resolve to the exact same hub coordinates (< 10km)
  const unique = [];
  for (const r of regions) {
    const dup = unique.some(
      (u) => u.name.toLowerCase() === r.name.toLowerCase() || haversineMeters(u.lat, u.lng, r.lat, r.lng) < 10_000
    );
    if (!dup) unique.push(r);
  }
  if (unique.length <= 2) return unique;

  const n = unique.length;
  const dist = (i, j) => haversineMeters(unique[i].lat, unique[i].lng, unique[j].lat, unique[j].lng);

  if (n <= 7) {
    // Exact shortest open path
    let bestCost = Infinity;
    let bestOrder = null;
    const used = new Array(n).fill(false);
    const path = [];

    const dfs = (cost) => {
      if (cost >= bestCost) return;
      if (path.length === n) {
        bestCost = cost;
        bestOrder = [...path];
        return;
      }
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        used[i] = true;
        const stepCost = path.length === 0 ? 0 : dist(path[path.length - 1], i);
        path.push(i);
        dfs(cost + stepCost);
        path.pop();
        used[i] = false;
      }
    };
    dfs(0);

    // Orient path so the user's first selected region is closer to the start than the end
    const ordered = bestOrder.map((i) => unique[i]);
    const firstIdx = ordered.findIndex((r) => r.name.toLowerCase() === unique[0].name.toLowerCase());
    if (firstIdx > (ordered.length - 1) / 2) ordered.reverse();
    return ordered;
  }

  // Fallback for > 7 regions: multi-start nearest neighbor
  let bestCost = Infinity;
  let bestOrder = unique;
  for (let start = 0; start < n; start++) {
    const remaining = new Set(Array.from({ length: n }, (_, i) => i));
    remaining.delete(start);
    const order = [start];
    let cost = 0;
    while (remaining.size > 0) {
      const curr = order[order.length - 1];
      let next = -1;
      let nextD = Infinity;
      for (const cand of remaining) {
        const d = dist(curr, cand);
        if (d < nextD) {
          nextD = d;
          next = cand;
        }
      }
      remaining.delete(next);
      order.push(next);
      cost += nextD;
    }
    if (cost < bestCost) {
      bestCost = cost;
      bestOrder = order.map((i) => unique[i]);
    }
  }
  return bestOrder;
}

export function allocateDaysToRegions(orderedRegions, totalDays) {
  const days = Math.max(1, totalDays);
  if (!orderedRegions || orderedRegions.length === 0) return [];

  // Pick up to `days` regions if user selected more regions than available days
  const activeRegions = orderedRegions.slice(0, days);
  const skippedRegions = orderedRegions.slice(days);

  const counts = activeRegions.map(() => Math.floor(days / activeRegions.length));
  let remainder = days % activeRegions.length;
  for (let i = 0; remainder > 0; i = (i + 1) % activeRegions.length) {
    counts[i] += 1;
    remainder -= 1;
  }

  const assignments = [];
  let dayNum = 1;
  let prevRegion = null;

  activeRegions.forEach((region, rIdx) => {
    const regionDays = counts[rIdx];
    for (let k = 0; k < regionDays; k++) {
      const isTransitionDay = k === 0 && prevRegion != null;
      const travelFromPrev = isTransitionDay ? estimateInterRegionTravel(prevRegion, region) : null;
      assignments.push({
        dayNumber: dayNum++,
        region,
        regionDayIndex: k + 1,
        regionTotalDays: regionDays,
        isTransitionDay,
        travelFromPrev,
      });
    }
    prevRegion = region;
  });

  return { assignments, activeRegions, skippedRegions };
}
