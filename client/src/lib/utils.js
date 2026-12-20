import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const BUDGET_TIERS = ["budget", "moderate", "upscale", "luxury"];
export const PACES = ["relaxed", "balanced", "packed"];
export const INTERESTS = [
  "food",
  "museums",
  "architecture",
  "nightlife",
  "nature",
  "shopping",
  "hidden_gems",
  "family",
];

export const INTEREST_LABELS = {
  food: "Food & Drink",
  museums: "Museums & Art",
  architecture: "Architecture",
  nightlife: "Nightlife",
  nature: "Parks & Nature",
  shopping: "Shopping",
  hidden_gems: "Hidden Gems",
  family: "Family-Friendly",
};

export const BUDGET_LABELS = {
  budget: { label: "Budget", desc: "Free sights & casual eats" },
  moderate: { label: "Moderate", desc: "Balanced value & highlights" },
  upscale: { label: "Upscale", desc: "Boutique & sit-down dining" },
  luxury: { label: "Luxury", desc: "Iconic & fine experiences" },
};

export const PACE_LABELS = {
  relaxed: { label: "Relaxed", desc: "3–4 stops/day" },
  balanced: { label: "Balanced", desc: "5 stops/day" },
  packed: { label: "Packed", desc: "6–7 stops/day" },
};

export function formatShortDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function formatDateRange(startDate, endDate) {
  const s = new Date(`${startDate}T00:00:00Z`);
  const e = new Date(`${endDate}T00:00:00Z`);
  const sameYear = s.getUTCFullYear() === e.getUTCFullYear();
  const sStr = s.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
  const eStr = e.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return startDate === endDate ? eStr : `${sStr} – ${eStr}`;
}

export function formatTime12h(hhmm) {
  const [h, m] = String(hhmm || "09:00").split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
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

export function buildGoogleMapsDayRouteUrl(items) {
  if (!items || items.length === 0) return null;
  if (items.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${items[0].lat},${items[0].lng}`;
  }
  const origin = `${items[0].lat},${items[0].lng}`;
  const destination = `${items[items.length - 1].lat},${items[items.length - 1].lng}`;
  const waypoints = items.slice(1, -1).slice(0, 9).map((p) => `${p.lat},${p.lng}`).join("|");
  const params = new URLSearchParams({ api: "1", origin, destination, travelmode: "walking" });
  if (waypoints) params.set("waypoints", waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function createDayColor(dayNumber) {
  const palette = ["#0f766e", "#c2410c", "#1d4ed8", "#7e22ce", "#b45309", "#be123c", "#047857", "#4338ca"];
  return palette[(Math.max(1, dayNumber) - 1) % palette.length];
}
