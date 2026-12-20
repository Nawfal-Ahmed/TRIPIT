import { buildGoogleMapsSearchUrl, defaultCostForPriceLevel, haversineMeters } from "../lib/utils.js";
import { DEMO_CITIES, demoCityToCandidates, findDemoCityByQueryOrCoords } from "./demo-catalog.js";

const INTEREST_TO_GOOGLE_TYPES = {
  food: ["restaurant", "bakery", "cafe"],
  museums: ["museum", "art_gallery"],
  architecture: ["tourist_attraction", "historical_landmark"],
  nightlife: ["bar", "night_club"],
  nature: ["park", "botanical_garden"],
  shopping: ["shopping_mall", "market"],
  hidden_gems: ["tourist_attraction", "cafe"],
  family: ["park", "museum", "zoo", "aquarium"],
};

function inferSlotHints(category) {
  const c = String(category || "").toLowerCase();
  if (c.includes("bakery") || c.includes("cafe") || c.includes("coffee")) return ["breakfast", "cafe"];
  if (c.includes("bar") || c.includes("night_club") || c.includes("pub")) return ["nightlife", "dinner"];
  if (c.includes("restaurant") || c.includes("food") || c.includes("catering") || c.includes("fast_food")) return ["lunch", "dinner"];
  return ["activity"];
}

function inferDuration(category) {
  const c = String(category || "").toLowerCase();
  if (c.includes("museum") || c.includes("gallery") || c.includes("aquarium")) return 105;
  if (c.includes("cafe") || c.includes("bakery")) return 40;
  if (c.includes("restaurant") || c.includes("catering")) return 75;
  if (c.includes("bar") || c.includes("nightlife") || c.includes("pub")) return 90;
  return 70;
}

function pickGeoapifyCategory(cats = []) {
  const segmentLists = cats.map((c) => String(c || "").toLowerCase().split("."));
  const preferredOrder = [
    "museum",
    "gallery",
    "church",
    "cathedral",
    "castle",
    "monument",
    "memorial",
    "sights",
    "park",
    "garden",
    "restaurant",
    "cafe",
    "bakery",
    "fast_food",
    "pub",
    "bar",
    "nightclub",
    "night_club",
    "shopping_mall",
    "marketplace",
  ];
  for (const key of preferredOrder) {
    if (segmentLists.some((segs) => segs.includes(key))) {
      return key === "sights" ? "landmark" : key === "nightclub" ? "night_club" : key;
    }
  }
  const dotted = [...cats].reverse().find((c) => c.includes("."));
  return (dotted || cats[0] || "attraction").split(".").pop();
}

class DemoPlacesProvider {
  name = "demo";

  async autocomplete(query, mode = "destination", bias) {
    const q = String(query || "").trim().toLowerCase();
    if (mode === "place") {
      const city = findDemoCityByQueryOrCoords(q, bias?.lat, bias?.lng);
      const places = city.places.filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.neighborhood.toLowerCase().includes(q)
      );
      return places.slice(0, 8).map((p) => ({
        placeId: `demo_${p.id}`,
        name: p.name,
        subtitle: `${p.neighborhood} · ${p.category.replace(/_/g, " ")}`,
        lat: p.lat,
        lng: p.lng,
        provider: "demo",
        category: p.category,
      }));
    }

    const matches = DEMO_CITIES.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q) || c.slug.includes(q)
    );
    return (matches.length > 0 ? matches : DEMO_CITIES).map((c) => ({
      placeId: `demo_city_${c.slug}`,
      name: c.name,
      subtitle: `${c.places.length} curated real places (Demo catalog)`,
      lat: c.lat,
      lng: c.lng,
      provider: "demo",
    }));
  }

  async fetchCandidates(params) {
    const city = findDemoCityByQueryOrCoords(params.destinationName, params.lat, params.lng);
    return demoCityToCandidates(city);
  }
}

class GooglePlacesProvider {
  name = "google";
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  async autocomplete(query, mode = "destination", bias) {
    if (!query?.trim()) return [];
    const body = {
      input: query,
      includedPrimaryTypes: mode === "destination" ? ["locality", "administrative_area_level_3"] : undefined,
    };
    if (bias) {
      body.locationBias = { circle: { center: { latitude: bias.lat, longitude: bias.lng }, radius: 20000 } };
    }
    const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": this.apiKey },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Google autocomplete failed: ${res.status}`);
    const data = await res.json();
    const top = (data.suggestions ?? []).slice(0, 6).map((s) => s.placePrediction).filter(Boolean);
    const results = [];
    for (const pred of top) {
      const detailRes = await fetch(`https://places.googleapis.com/v1/places/${pred.placeId}`, {
        headers: { "X-Goog-Api-Key": this.apiKey, "X-Goog-FieldMask": "location,primaryType,formattedAddress" },
      });
      if (!detailRes.ok) continue;
      const detail = await detailRes.json();
      if (!detail.location) continue;
      results.push({
        placeId: pred.placeId,
        name: pred.structuredFormat?.mainText?.text ?? pred.text?.text ?? query,
        subtitle: pred.structuredFormat?.secondaryText?.text ?? detail.formattedAddress ?? "",
        lat: detail.location.latitude,
        lng: detail.location.longitude,
        provider: "google",
        category: detail.primaryType,
      });
    }
    return results;
  }

  async fetchCandidates(params) {
    const typeSet = new Set(["tourist_attraction", "restaurant", "cafe"]);
    for (const interest of params.interests || []) {
      for (const t of INTEREST_TO_GOOGLE_TYPES[interest] ?? []) typeSet.add(t);
    }
    const priceMap = {
      PRICE_LEVEL_FREE: 0,
      PRICE_LEVEL_INEXPENSIVE: 1,
      PRICE_LEVEL_MODERATE: 2,
      PRICE_LEVEL_EXPENSIVE: 3,
      PRICE_LEVEL_VERY_EXPENSIVE: 4,
    };
    const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": this.apiKey,
        "X-Goog-FieldMask": [
          "places.id", "places.displayName", "places.location", "places.primaryType", "places.types",
          "places.rating", "places.userRatingCount", "places.priceLevel", "places.formattedAddress",
          "places.googleMapsUri", "places.businessStatus", "places.regularOpeningHours", "places.editorialSummary",
        ].join(","),
      },
      body: JSON.stringify({
        includedTypes: Array.from(typeSet).slice(0, 10),
        maxResultCount: 20,
        locationRestriction: { circle: { center: { latitude: params.lat, longitude: params.lng }, radius: params.radiusMeters ?? 7000 } },
        rankPreference: "POPULARITY",
      }),
    });
    if (!res.ok) throw new Error(`Google Places searchNearby failed: ${res.status}`);
    const data = await res.json();
    const out = [];
    let idx = 1;
    for (const p of data.places ?? []) {
      if (!p.location || !p.displayName?.text) continue;
      const category = p.primaryType ?? "attraction";
      const priceLevel = p.priceLevel ? priceMap[p.priceLevel] ?? 2 : null;
      const openingHours = p.regularOpeningHours?.periods
        ?.filter((pd) => pd.open && pd.close)
        .map((pd) => ({
          day: pd.open.day,
          open: `${String(pd.open.hour).padStart(2, "0")}:${String(pd.open.minute).padStart(2, "0")}`,
          close: `${String(pd.close.hour).padStart(2, "0")}:${String(pd.close.minute).padStart(2, "0")}`,
        }));
      const tags = new Set();
      const joined = (p.types ?? []).join(" ").toLowerCase();
      if (joined.includes("restaurant") || joined.includes("cafe") || joined.includes("bakery")) tags.add("food");
      if (joined.includes("museum") || joined.includes("gallery")) tags.add("museums");
      if (joined.includes("park") || joined.includes("garden")) tags.add("nature");
      if (joined.includes("bar") || joined.includes("night_club")) tags.add("nightlife");
      if (joined.includes("market") || joined.includes("shopping")) tags.add("shopping");
      if (joined.includes("landmark") || joined.includes("tourist_attraction")) tags.add("architecture");
      if (tags.size === 0) tags.add("hidden_gems");

      out.push({
        candidateId: `cand_${String(idx++).padStart(3, "0")}`,
        providerPlaceId: p.id,
        provider: "google",
        name: p.displayName.text,
        lat: p.location.latitude,
        lng: p.location.longitude,
        category,
        slotHints: inferSlotHints(category),
        interestTags: Array.from(tags),
        neighborhood: p.formattedAddress?.split(",")[1]?.trim() || params.destinationName.split(",")[0],
        priceLevel,
        rating: p.rating ?? null,
        reviewCount: p.userRatingCount ?? null,
        estimatedCostUsd: defaultCostForPriceLevel(priceLevel, category),
        typicalDurationMin: inferDuration(category),
        openingHours,
        address: p.formattedAddress,
        mapsUrl: p.googleMapsUri ?? buildGoogleMapsSearchUrl(p.displayName.text, p.location.latitude, p.location.longitude, p.id),
        businessStatus: p.businessStatus === "CLOSED_PERMANENTLY" ? "closed_permanently" : "operational",
        description: p.editorialSummary?.text,
      });
    }
    return out;
  }
}

class GeoapifyPlacesProvider {
  name = "geoapify";
  constructor(apiKey) {
    this.apiKey = apiKey;
  }

  async autocomplete(query, mode = "destination", bias) {
    if (!query?.trim()) return [];
    const params = new URLSearchParams({ text: query, limit: "6", apiKey: this.apiKey });
    if (mode === "destination") params.set("type", "city");
    if (bias) params.set("bias", `proximity:${bias.lng},${bias.lat}`);
    const res = await fetch(`https://api.geoapify.com/v1/geocode/autocomplete?${params.toString()}`);
    if (!res.ok) throw new Error(`Geoapify autocomplete failed: ${res.status}`);
    const data = await res.json();
    return (data.features ?? []).map((f) => ({
      placeId: f.properties.place_id,
      name: f.properties.name || f.properties.city || f.properties.formatted,
      subtitle: f.properties.country || f.properties.formatted,
      lat: f.properties.lat,
      lng: f.properties.lon,
      provider: "geoapify",
    }));
  }

  async fetchCandidates(params) {
    const dayCount = Math.max(1, Number(params.dayCount || 3));
    const radius = params.radiusMeters ?? Math.min(18000, 7000 + dayCount * 1500);
    const sightCats = "tourism.sights,entertainment.museum,leisure.park,commercial.shopping_mall";
    const foodCats = "catering.restaurant,catering.cafe,catering.bar";

    const [sightRes, foodRes] = await Promise.all([
      fetch(`https://api.geoapify.com/v2/places?categories=${sightCats}&filter=circle:${params.lng},${params.lat},${radius}&limit=60&apiKey=${this.apiKey}`),
      fetch(`https://api.geoapify.com/v2/places?categories=${foodCats}&filter=circle:${params.lng},${params.lat},${radius}&limit=40&apiKey=${this.apiKey}`),
    ]);

    if (!sightRes.ok && !foodRes.ok) {
      throw new Error(`Geoapify places failed: ${sightRes.status}`);
    }

    const sightData = sightRes.ok ? await sightRes.json() : { features: [] };
    const foodData = foodRes.ok ? await foodRes.json() : { features: [] };

    const seenIds = new Set();
    const combinedFeatures = [];
    for (const f of [...(sightData.features ?? []), ...(foodData.features ?? [])]) {
      const pid = f?.properties?.place_id;
      if (!pid || seenIds.has(pid)) continue;
      seenIds.add(pid);
      combinedFeatures.push(f);
    }

    const results = [];
    let idx = 1;
    for (const f of combinedFeatures) {
      const p = f.properties;
      if (!p.name || haversineMeters(params.lat, params.lng, p.lat, p.lon) > radius * 1.5) continue;
      const cats = p.categories ?? [];
      const cat = pickGeoapifyCategory(cats);
      const tags = new Set();
      if (cats.some((c) => c.includes("restaurant") || c.includes("cafe"))) tags.add("food");
      if (cats.some((c) => c.includes("museum"))) tags.add("museums");
      if (cats.some((c) => c.includes("park"))) tags.add("nature");
      if (cats.some((c) => c.includes("bar"))) tags.add("nightlife");
      if (cats.some((c) => c.includes("sights"))) tags.add("architecture");
      if (cats.some((c) => c.includes("shopping"))) tags.add("shopping");
      if (tags.size === 0) tags.add("hidden_gems");
      results.push({
        candidateId: `cand_${String(idx++).padStart(3, "0")}`,
        providerPlaceId: `geoapify_${p.place_id}`,
        provider: "geoapify",
        name: p.name,
        lat: p.lat,
        lng: p.lon,
        category: cat,
        slotHints: inferSlotHints(cat),
        interestTags: Array.from(tags),
        neighborhood: p.suburb || p.district || params.destinationName.split(",")[0],
        priceLevel: null,
        rating: null,
        reviewCount: null,
        estimatedCostUsd: defaultCostForPriceLevel(2, cat),
        typicalDurationMin: inferDuration(cat),
        address: p.formatted,
        mapsUrl: buildGoogleMapsSearchUrl(p.name, p.lat, p.lon),
        businessStatus: "operational",
      });
    }
    return results;
  }
}

export function getPlacesProvider() {
  if (process.env.GOOGLE_PLACES_API_KEY) return new GooglePlacesProvider(process.env.GOOGLE_PLACES_API_KEY);
  if (process.env.GEOAPIFY_API_KEY) return new GeoapifyPlacesProvider(process.env.GEOAPIFY_API_KEY);
  return new DemoPlacesProvider();
}

export function getDemoFallbackProvider() {
  return new DemoPlacesProvider();
}
