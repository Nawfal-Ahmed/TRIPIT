import { Router } from "express";
import { getCachedQuery, setCachedQuery } from "../lib/repository.js";
import { getCountryCode, isKnownInOtherCountry, searchLocalRegions, similarityScore } from "../lib/regions.js";

const router = Router();
const USER_AGENT = "TRIPIT-TripPlanner/1.0 (+https://tripit-eight.vercel.app)";
const ALLOWED_PLACE_TYPES = new Set([
  "country", "state", "region", "province", "territory", "county", "state_district",
  "district", "city", "town", "municipality", "village", "borough", "suburb",
  "island", "archipelago", "administrative", "hamlet", "locality",
]);

async function queryNominatimInCountry(country, query) {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const cc = getCountryCode(country);
  const cacheKey = `region_nom_v2:${(cc || country).toLowerCase()}:${trimmed.toLowerCase()}`;
  const cached = await getCachedQuery(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({ q: cc ? trimmed : `${trimmed}, ${country}`, format: "json", addressdetails: "1", limit: "8", "accept-language": "en" });
  if (cc) params.set("countrycodes", cc);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) return [];
    const rows = await res.json();
    const results = [];
    const seen = new Set();
    for (const row of rows) {
      const cls = String(row.class || "").toLowerCase();
      const typ = String(row.type || row.addresstype || "").toLowerCase();
      if (cls !== "boundary" && cls !== "place") continue;
      if (typ && !ALLOWED_PLACE_TYPES.has(typ)) continue;
      const addr = row.address ?? {};
      if (cc && addr.country_code && addr.country_code.toLowerCase() !== cc) continue;
      if (!cc && addr.country && !addr.country.toLowerCase().includes(country.toLowerCase())) continue;

      const placeName = String(row.name || addr.city || addr.town || addr.state || row.display_name.split(",")[0]).trim();
      if (!placeName || seen.has(placeName.toLowerCase())) continue;
      seen.add(placeName.toLowerCase());
      const statePart = addr.state && addr.state.toLowerCase() !== placeName.toLowerCase() ? addr.state : "";
      const score = similarityScore(trimmed, placeName);
      results.push({
        name: placeName,
        subtitle: [statePart, addr.country || country].filter(Boolean).join(" · "),
        score: Math.max(score, 0.7),
        matchType: placeName.toLowerCase() === trimmed.toLowerCase() ? "exact" : placeName.toLowerCase().startsWith(trimmed.toLowerCase()) ? "prefix" : "fuzzy",
        verifiedBy: "openstreetmap",
        lat: Number(row.lat),
        lng: Number(row.lon),
      });
    }
    await setCachedQuery(cacheKey, "osm", results, 24 * 7);
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

router.get("/search", async (req, res) => {
  const country = String(req.query.country ?? "").trim();
  const q = String(req.query.q ?? "").trim();
  const resolve = req.query.resolve === "1";
  if (!country) return res.json({ suggestions: [], status: "empty" });

  const localHits = searchLocalRegions(country, q, 6).map((h) => ({
    name: h.name,
    subtitle: [h.hint, h.type === "city" ? "City" : "State / Region", country].filter(Boolean).join(" · "),
    score: h.score,
    matchType: h.matchType,
    verifiedBy: h.verifiedBy,
    hubCity: h.hubCity ?? h.name,
    lat: h.lat ?? undefined,
    lng: h.lng ?? undefined,
  }));
  const remoteHits = q.length >= 2 ? await queryNominatimInCountry(country, q) : [];

  const merged = new Map();
  for (const hit of [...localHits, ...remoteHits]) {
    const key = hit.name.toLowerCase();
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, hit);
    } else if (hit.score > existing.score) {
      merged.set(key, {
        ...hit,
        hubCity: hit.hubCity ?? existing.hubCity,
        lat: hit.lat ?? existing.lat,
        lng: hit.lng ?? existing.lng,
      });
    } else {
      // Never drop valid coordinates or hubCity from the secondary hit
      merged.set(key, {
        ...existing,
        hubCity: existing.hubCity ?? hit.hubCity,
        lat: existing.lat ?? hit.lat,
        lng: existing.lng ?? hit.lng,
      });
    }
  }
  const suggestions = Array.from(merged.values())
    .sort((a, b) => (Math.abs(b.score - a.score) > 0.04 ? b.score - a.score : a.verifiedBy === "catalog" ? -1 : 1))
    .slice(0, 7);

  if (!resolve) return res.json({ suggestions });
  if (!q) return res.json({ status: "not_found", message: "Enter a state, region, or city." });

  const localExact = localHits.find((h) => h.name.toLowerCase() === q.toLowerCase());
  const otherCountry = !localExact ? isKnownInOtherCountry(q, country) : null;
  if (otherCountry) {
    return res.json({
      status: "wrong_country",
      original: q,
      suggestions: suggestions.slice(0, 3),
      message: `"${q}" is in ${otherCountry}, not ${country}. Pick a place in ${country}.`,
    });
  }

  const exact = suggestions.find((s) => s.name.toLowerCase() === q.toLowerCase());
  if (exact) return res.json({ status: "exact", original: q, match: exact, suggestions });

  const best = suggestions[0];
  if (best && best.score >= 0.56) {
    return res.json({ status: "corrected", original: q, match: best, suggestions });
  }
  return res.json({
    status: "not_found",
    original: q,
    suggestions: suggestions.slice(0, 3),
    message: `Could not verify "${q}" inside ${country}. Check the spelling or pick a suggestion.`,
  });
});

export default router;
