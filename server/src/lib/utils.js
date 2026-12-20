export function enumerateDates(startDate, endDate) {
  const dates = [];
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  const current = new Date(start);
  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

export function getDayOfWeek(dateStr) {
  return new Date(`${dateStr}T00:00:00Z`).getUTCDay();
}

export function formatShortDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || "09:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function formatTime12h(hhmm) {
  const [h, m] = String(hhmm || "09:00").split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function roundToNearest5(mins) {
  return Math.round(mins / 5) * 5;
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6_371_000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function estimateTravelLeg(lat1, lng1, lat2, lng2, mode = "walk") {
  const straight = haversineMeters(lat1, lng1, lat2, lng2);
  const meters = Math.max(50, Math.round(straight * 1.28));
  let effectiveMode = mode;
  if (mode === "walk" && meters > 2400) effectiveMode = "transit";
  const speed = effectiveMode === "walk" ? 78 : effectiveMode === "transit" ? 310 : 480;
  const overhead = effectiveMode === "walk" ? 1 : effectiveMode === "transit" ? 7 : 5;
  const minutes = Math.max(3, Math.ceil(meters / speed + overhead));
  return { meters, minutes, effectiveMode };
}

export function formatDistance(meters) {
  if (meters == null) return "";
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatPriceLevel(level) {
  if (level == null) return "";
  if (level === 0) return "Free";
  return "$".repeat(Math.min(4, Math.max(1, level)));
}

export function paceStopRange(pace) {
  switch (pace) {
    case "relaxed":
      return { min: 3, target: 4, max: 4, startMin: 9 * 60 + 30 };
    case "packed":
      return { min: 6, target: 7, max: 8, startMin: 8 * 60 + 30 };
    default:
      return { min: 4, target: 5, max: 6, startMin: 9 * 60 };
  }
}

export function budgetTargetLevels(tier) {
  switch (tier) {
    case "budget":
      return [0, 1];
    case "moderate":
      return [0, 1, 2];
    case "upscale":
      return [1, 2, 3];
    case "luxury":
      return [2, 3, 4];
    default:
      return [0, 1, 2];
  }
}

export function defaultCostForPriceLevel(priceLevel, category) {
  if (priceLevel === 0) return 0;
  const isFood = ["restaurant", "cafe", "bakery", "bar", "nightlife", "food_market", "ramen", "bistro"].some((k) =>
    String(category || "").toLowerCase().includes(k)
  );
  if (isFood) return [0, 14, 30, 62, 120][priceLevel ?? 2] ?? 28;
  return [0, 10, 22, 42, 85][priceLevel ?? 1] ?? 18;
}

export function buildGoogleMapsSearchUrl(name, lat, lng, placeId) {
  const params = new URLSearchParams({ api: "1", query: name });
  if (placeId && !placeId.startsWith("demo_") && !placeId.startsWith("osm_")) {
    params.set("query_place_id", placeId);
  } else {
    params.set("query", `${lat},${lng}`);
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function buildGoogleMapsDayRouteUrl(items) {
  if (!items || items.length === 0) return null;
  if (items.length === 1) {
    return buildGoogleMapsSearchUrl(items[0].name, items[0].lat, items[0].lng);
  }
  const origin = `${items[0].lat},${items[0].lng}`;
  const destination = `${items[items.length - 1].lat},${items[items.length - 1].lng}`;
  const waypoints = items
    .slice(1, -1)
    .slice(0, 9)
    .map((p) => `${p.lat},${p.lng}`)
    .join("|");
  const params = new URLSearchParams({ api: "1", origin, destination, travelmode: "walking" });
  if (waypoints) params.set("waypoints", waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
