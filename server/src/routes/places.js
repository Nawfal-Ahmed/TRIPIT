import { Router } from "express";
import { PlacePhoto } from "../models/Caches.js";
import { getDemoFallbackProvider, getPlacesProvider } from "../providers/places.js";

const router = Router();
const USER_AGENT = "TRIPIT-TripPlanner/1.0 (https://localhost; educational dev app)";
const BAD_IMAGE_PATTERNS = /\.(svg|tif|tiff|pdf|webm|ogv|gif)$/i;
const BAD_TITLE_WORDS = /\b(logo|map|flag|coat of arms|emblem|icon|locator|diagram|chart|plan|seal|symbol|wordmark|signature)\b/i;

const memoryPhotoCache = new Map();
const inFlightPhotoLookups = new Map();
const MAX_MEM_CACHE = 1200;

function setMemCache(key, value) {
  if (memoryPhotoCache.size >= MAX_MEM_CACHE) {
    const oldestKey = memoryPhotoCache.keys().next().value;
    if (oldestKey) memoryPhotoCache.delete(oldestKey);
  }
  memoryPhotoCache.set(key, { value, expiresAt: Date.now() + (value.imageUrl ? 6 : 0.25) * 3_600_000 });
}

function getMemCache(key) {
  const entry = memoryPhotoCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryPhotoCache.delete(key);
    return null;
  }
  return entry.value;
}

function makePhotoCacheKey(name, city, category) {
  const cityShort = String(city || "").split(",")[0].trim().toLowerCase();
  return `v4|${String(name || "").trim().toLowerCase()}|${cityShort}|${String(category || "").trim().toLowerCase()}`;
}

function isGoodImageUrl(url, title) {
  if (!url || !url.startsWith("http")) return false;
  if (BAD_IMAGE_PATTERNS.test(url.split("?")[0])) return false;
  if (title && BAD_TITLE_WORDS.test(title)) return false;
  return true;
}

function normalizeQuery(raw) {
  return String(raw || "").replace(/\([^)]*\)/g, " ").replace(/&/g, " ").replace(/\s+/g, " ").trim();
}

function significantTokens(text) {
  return normalizeQuery(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !["the", "and", "for", "walk", "tour", "old", "new", "city", "street", "alley", "market"].includes(w));
}

function hashString(input) {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}

async function fetchWithTimeout(url, timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, headers: { "User-Agent": USER_AGENT } });
  } finally {
    clearTimeout(timer);
  }
}

async function lookupWikipediaSearch(name, city) {
  const cleanName = normalizeQuery(name);
  const cleanCity = city.split(",")[0].trim();
  const tokens = significantTokens(cleanName);
  const params = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrsearch: `${cleanName} ${cleanCity}`.trim(),
    gsrlimit: "5", prop: "pageimages", piprop: "thumbnail", pithumbsize: "320", pilimit: "5",
  });
  const res = await fetchWithTimeout(`https://en.wikipedia.org/w/api.php?${params.toString()}`);
  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  for (const p of pages) {
    if (!isGoodImageUrl(p.thumbnail?.source, p.title)) continue;
    if (tokens.length > 0 && !tokens.some((t) => p.title.toLowerCase().includes(t))) continue;
    return { imageUrl: p.thumbnail.source, attribution: `Wikipedia · ${p.title}` };
  }
  return null;
}

async function lookupWikimediaCommons(query, requiredTokens, seed = 0) {
  const params = new URLSearchParams({
    action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrsearch: query,
    gsrlimit: "8", prop: "imageinfo", iiprop: "url|mime|size", iiurlwidth: "320",
  });
  const res = await fetchWithTimeout(`https://commons.wikimedia.org/w/api.php?${params.toString()}`);
  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  const valid = [];
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    if (!info) continue;
    if (info.mime && !["image/jpeg", "image/png", "image/webp"].some((m) => info.mime.startsWith(m))) continue;
    if (info.width && info.height && (info.width < 300 || info.height / info.width > 2.4 || info.width / info.height > 2.8)) continue;
    const url = info.thumburl || info.url;
    if (!isGoodImageUrl(url, p.title)) continue;
    if (requiredTokens.length > 0 && !requiredTokens.some((t) => p.title.toLowerCase().includes(t))) continue;
    valid.push({ imageUrl: url, attribution: `Wikimedia Commons · ${p.title.replace(/^File:/i, "").slice(0, 60)}` });
  }
  return valid.length ? valid[Math.abs(seed) % valid.length] : null;
}

function buildRelevantFallbackQuery(name, cityShort, category) {
  const n = name.toLowerCase();
  const c = category.toLowerCase();
  if (n.includes("ramen")) return `ramen bowl ${cityShort}`;
  if (n.includes("sushi") || n.includes("omakase")) return `sushi ${cityShort}`;
  if (n.includes("soba")) return `soba noodles ${cityShort}`;
  if (n.includes("udon")) return `udon noodles ${cityShort}`;
  if (n.includes("matcha")) return `matcha tea ${cityShort}`;
  if (n.includes("coffee") || n.includes("roaster") || n.includes("espresso") || n.includes("koffee")) return `coffee cafe interior ${cityShort}`;
  if (n.includes("bakery") || n.includes("pain") || n.includes("pastel") || n.includes("pastéis")) return `pastry bakery ${cityShort}`;
  if (n.includes("pizza")) return `pizza restaurant ${cityShort}`;
  if (n.includes("dosa") || n.includes("tiffin")) return `masala dosa ${cityShort}`;
  if (n.includes("fado")) return `fado lisbon music`;
  if (n.includes("izakaya") || n.includes("yokocho")) return `izakaya alley ${cityShort}`;
  if (n.includes("brew") || n.includes("cocktail") || n.includes("bar")) return `cocktail bar interior ${cityShort}`;
  if (n.includes("market")) return `street market food ${cityShort}`;
  if (c.includes("cafe") || c.includes("bakery")) return `cafe ${cityShort}`;
  if (c.includes("restaurant")) return `restaurant food ${cityShort}`;
  if (c.includes("nightlife") || c.includes("bar")) return `nightlife bar ${cityShort}`;
  if (c.includes("museum") || c.includes("gallery")) return `museum gallery ${cityShort}`;
  if (c.includes("park") || c.includes("nature")) return `park garden ${cityShort}`;
  if (c.includes("stay") || c.includes("hotel")) return `${name} ${cityShort} street`;
  return `architecture street ${cityShort}`;
}

function buildBroadCategoryQuery(category) {
  const c = category.toLowerCase();
  if (c.includes("cafe") || c.includes("coffee") || c.includes("bakery")) return "specialty coffee cafe latte";
  if (c.includes("restaurant") || c.includes("bistro") || c.includes("ramen")) return "restaurant dining dish table";
  if (c.includes("food_market") || c.includes("market")) return "street food market stalls";
  if (c.includes("bar") || c.includes("nightlife")) return "cocktail bar lounge night";
  if (c.includes("museum") || c.includes("gallery")) return "art museum gallery interior";
  if (c.includes("park") || c.includes("nature") || c.includes("garden")) return "city park garden trees";
  if (c.includes("stay") || c.includes("hotel")) return "boutique hotel room interior";
  return "historic architecture landmark";
}

router.get("/autocomplete", async (req, res) => {
  const q = String(req.query.q ?? "");
  const mode = req.query.mode === "place" ? "place" : "destination";
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const bias = Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat && req.query.lng ? { lat, lng } : undefined;
  const provider = getPlacesProvider();
  try {
    const results = await provider.autocomplete(q, mode, bias);
    res.json({ provider: provider.name, results });
  } catch {
    const fallback = getDemoFallbackProvider();
    res.json({ provider: fallback.name, results: await fallback.autocomplete(q, mode, bias) });
  }
});

async function resolvePhotoUncached(name, city, category) {
  const cityShort = String(city || "").split(",")[0].trim();
  const [wikiHit, commonsExactHit] = await Promise.all([
    lookupWikipediaSearch(name, city).catch(() => null),
    lookupWikimediaCommons(`${normalizeQuery(name)} ${cityShort}`, significantTokens(name)).catch(() => null),
  ]);

  let hit = wikiHit || commonsExactHit;
  let source = wikiHit ? "wikipedia" : "commons";

  if (!hit) {
    const fq = buildRelevantFallbackQuery(name, cityShort, category);
    const bq = buildBroadCategoryQuery(category);
    const [fallbackHit, broadHit] = await Promise.all([
      lookupWikimediaCommons(fq, [], hashString(`${name}|${category}`)).catch(() => null),
      lookupWikimediaCommons(bq, [], hashString(`${name}|broad`)).catch(() => null),
    ]);
    if (fallbackHit) {
      hit = { imageUrl: fallbackHit.imageUrl, attribution: `Similar photo (${fq}) · ${fallbackHit.attribution}` };
      source = "representative";
    } else if (broadHit) {
      hit = { imageUrl: broadHit.imageUrl, attribution: `Similar photo (${bq}) · ${broadHit.attribution}` };
      source = "representative";
    }
  }

  return {
    imageUrl: hit?.imageUrl ?? null,
    source: hit ? source : "none",
    attribution: hit?.attribution ?? null,
  };
}

async function resolvePhoto(name, city, category, preloadedDbHit = undefined) {
  const cacheKey = makePhotoCacheKey(name, city, category);
  const mem = getMemCache(cacheKey);
  if (mem) return mem;

  if (preloadedDbHit && new Date(preloadedDbHit.expiresAt).getTime() > Date.now()) {
    const result = { imageUrl: preloadedDbHit.imageUrl, source: preloadedDbHit.source, attribution: preloadedDbHit.attribution };
    setMemCache(cacheKey, result);
    return result;
  }

  if (preloadedDbHit === undefined) {
    const cached = await PlacePhoto.findOne({ cacheKey }).lean();
    if (cached && new Date(cached.expiresAt).getTime() > Date.now()) {
      const result = { imageUrl: cached.imageUrl, source: cached.source, attribution: cached.attribution };
      setMemCache(cacheKey, result);
      return result;
    }
  }

  if (inFlightPhotoLookups.has(cacheKey)) return inFlightPhotoLookups.get(cacheKey);

  const task = resolvePhotoUncached(name, city, category)
    .then(async (result) => {
      setMemCache(cacheKey, result);
      const ttlDays = result.imageUrl ? 30 : 1;
      PlacePhoto.findOneAndUpdate(
        { cacheKey },
        { cacheKey, ...result, expiresAt: new Date(Date.now() + ttlDays * 86_400_000) },
        { upsert: true }
      ).catch(() => {});
      return result;
    })
    .catch(() => ({ imageUrl: null, source: "error", attribution: null }))
    .finally(() => {
      inFlightPhotoLookups.delete(cacheKey);
    });

  inFlightPhotoLookups.set(cacheKey, task);
  return task;
}

router.post("/photos/batch", async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 60) : [];
  if (items.length === 0) return res.json({ photos: {} });

  const normalized = items
    .map((it) => {
      const name = String(it?.name ?? "").trim();
      const city = String(it?.city ?? "").trim();
      const category = String(it?.category ?? "activity").trim().toLowerCase();
      if (!name) return null;
      return {
        clientKey: `${name.toLowerCase()}|${city.toLowerCase()}|${category}`,
        cacheKey: makePhotoCacheKey(name, city, category),
        name,
        city,
        category,
      };
    })
    .filter(Boolean);

  const results = {};
  const missingFromMem = [];
  const seenKeys = new Set();

  for (const item of normalized) {
    if (seenKeys.has(item.clientKey)) continue;
    seenKeys.add(item.clientKey);
    const mem = getMemCache(item.cacheKey);
    if (mem) results[item.clientKey] = mem;
    else missingFromMem.push(item);
  }

  let dbMap = new Map();
  if (missingFromMem.length > 0) {
    const dbRows = await PlacePhoto.find({ cacheKey: { $in: missingFromMem.map((x) => x.cacheKey) } }).lean();
    dbMap = new Map(dbRows.map((row) => [row.cacheKey, row]));
  }

  const toFetch = [];
  for (const item of missingFromMem) {
    const dbRow = dbMap.get(item.cacheKey);
    if (dbRow && new Date(dbRow.expiresAt).getTime() > Date.now()) {
      const val = { imageUrl: dbRow.imageUrl, source: dbRow.source, attribution: dbRow.attribution };
      setMemCache(item.cacheKey, val);
      results[item.clientKey] = val;
    } else {
      toFetch.push(item);
    }
  }

  // Concurrency pool of 8 so uncached photos resolve quickly without overwhelming Wikimedia
  let idx = 0;
  const worker = async () => {
    while (idx < toFetch.length) {
      const current = toFetch[idx++];
      results[current.clientKey] = await resolvePhoto(current.name, current.city, current.category, null);
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, toFetch.length) }, () => worker()));

  res.setHeader("Cache-Control", "public, max-age=3600");
  res.json({ photos: results });
});

router.get("/photo", async (req, res) => {
  const name = String(req.query.q ?? "").trim();
  const city = String(req.query.city ?? "").trim();
  const category = String(req.query.category ?? "").trim().toLowerCase();
  if (!name) return res.status(400).json({ imageUrl: null, source: "none" });

  const result = await resolvePhoto(name, city, category);
  if (result.imageUrl) res.setHeader("Cache-Control", "public, max-age=86400");
  res.json(result);
});

export default router;
