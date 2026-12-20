import { useEffect, useState } from "react";
import { BedDouble, Building2, Coffee, Landmark, Moon, ShoppingBag, Trees, Utensils } from "lucide-react";
import { cn } from "../lib/utils.js";

const photoMemoryCache = new Map();
const photoInFlight = new Map();
const photoListeners = new Map();

function makeKey(query, city, category) {
  return `${String(query || "").trim().toLowerCase()}|${String(city || "").trim().toLowerCase()}|${String(category || "activity").trim().toLowerCase()}`;
}

function notifyKey(key, data) {
  const subs = photoListeners.get(key);
  if (!subs) return;
  for (const fn of subs) fn(data);
}

function preloadImageUrl(url) {
  if (!url || typeof Image === "undefined") return;
  const img = new Image();
  img.referrerPolicy = "no-referrer";
  img.decoding = "async";
  img.src = url;
}

export function subscribePlacePhoto(query, city, category, callback) {
  const key = makeKey(query, city, category);
  let subs = photoListeners.get(key);
  if (!subs) {
    subs = new Set();
    photoListeners.set(key, subs);
  }
  subs.add(callback);
  return () => {
    subs.delete(callback);
    if (subs.size === 0) photoListeners.delete(key);
  };
}

export function getCachedPlacePhoto(query, city, category) {
  return photoMemoryCache.get(makeKey(query, city, category)) ?? null;
}

export async function prefetchPlacePhotos(items) {
  const unique = [];
  const seen = new Set();
  for (const it of items || []) {
    const name = String(it?.name ?? "").trim();
    const city = String(it?.city ?? "").trim();
    const category = String(it?.category ?? "activity").trim().toLowerCase();
    if (!name) continue;
    const key = makeKey(name, city, category);
    if (seen.has(key) || photoMemoryCache.has(key) || photoInFlight.has(key)) continue;
    seen.add(key);
    unique.push({ key, name, city, category });
  }
  if (unique.length === 0) return;

  const batchPromise = fetch("/api/places/photos/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: unique.map(({ name, city, category }) => ({ name, city, category })) }),
  })
    .then(async (r) => (r.ok ? r.json() : { photos: {} }))
    .catch(() => ({ photos: {} }))
    .then(({ photos = {} }) => {
      for (const u of unique) {
        const res = photos[u.key] ?? { imageUrl: null, source: "none" };
        photoMemoryCache.set(u.key, res);
        photoInFlight.delete(u.key);
        if (res.imageUrl) preloadImageUrl(res.imageUrl);
        notifyKey(u.key, res);
      }
      return photos;
    });

  for (const u of unique) {
    photoInFlight.set(
      u.key,
      batchPromise.then((photos) => photos?.[u.key] ?? photoMemoryCache.get(u.key) ?? { imageUrl: null, source: "none" })
    );
  }
  await batchPromise;
}

let microBatchQueue = [];
let microBatchTimer = null;

function flushMicroBatch() {
  microBatchTimer = null;
  const batch = microBatchQueue;
  microBatchQueue = [];
  if (batch.length === 0) return;

  fetch("/api/places/photos/batch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: batch.map(({ name, city, category }) => ({ name, city, category })) }),
  })
    .then(async (r) => (r.ok ? r.json() : { photos: {} }))
    .catch(() => ({ photos: {} }))
    .then(({ photos = {} }) => {
      for (const entry of batch) {
        const res = photos[entry.key] ?? { imageUrl: null, source: "none" };
        photoMemoryCache.set(entry.key, res);
        photoInFlight.delete(entry.key);
        if (res.imageUrl) preloadImageUrl(res.imageUrl);
        notifyKey(entry.key, res);
        entry.resolve(res);
      }
    });
}

export function fetchPlacePhoto(query, city, category) {
  const name = String(query ?? "").trim();
  const cleanCity = String(city ?? "").trim();
  const cleanCat = String(category ?? "activity").trim().toLowerCase();
  const key = makeKey(name, cleanCity, cleanCat);
  if (photoMemoryCache.has(key)) return Promise.resolve(photoMemoryCache.get(key));
  if (photoInFlight.has(key)) return photoInFlight.get(key);

  const req = new Promise((resolve) => {
    microBatchQueue.push({ key, name, city: cleanCity, category: cleanCat, resolve });
    if (!microBatchTimer) microBatchTimer = setTimeout(flushMicroBatch, 16);
  });
  photoInFlight.set(key, req);
  return req;
}

function getCategoryFallback(category) {
  const c = String(category || "").toLowerCase();
  if (c.includes("cafe") || c.includes("coffee") || c.includes("bakery")) return { Icon: Coffee, gradient: "from-amber-100 to-orange-100 text-amber-700" };
  if (c.includes("restaurant") || c.includes("food") || c.includes("ramen") || c.includes("bistro")) return { Icon: Utensils, gradient: "from-rose-100 to-amber-100 text-rose-700" };
  if (c.includes("bar") || c.includes("nightlife")) return { Icon: Moon, gradient: "from-indigo-100 to-purple-100 text-indigo-700" };
  if (c.includes("park") || c.includes("nature") || c.includes("garden")) return { Icon: Trees, gradient: "from-emerald-100 to-teal-100 text-emerald-700" };
  if (c.includes("shop") || c.includes("market")) return { Icon: ShoppingBag, gradient: "from-pink-100 to-orange-100 text-pink-700" };
  if (c.includes("stay") || c.includes("hotel")) return { Icon: BedDouble, gradient: "from-sky-100 to-teal-100 text-teal-700" };
  if (c.includes("museum") || c.includes("gallery")) return { Icon: Landmark, gradient: "from-slate-100 to-sky-100 text-slate-700" };
  return { Icon: Building2, gradient: "from-teal-100 to-sky-100 text-teal-700" };
}

export function PlacePhoto({ name, city, category = "activity", className }) {
  const cacheKey = makeKey(name, city, category);
  const [photo, setPhoto] = useState(() => photoMemoryCache.get(cacheKey) ?? null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    setImgError(false);
    const cached = photoMemoryCache.get(cacheKey);
    if (cached) {
      setPhoto(cached);
      return undefined;
    }
    const unsubscribe = subscribePlacePhoto(name, city, category, (res) => {
      if (active) setPhoto(res);
    });
    fetchPlacePhoto(name, city, category).then((res) => {
      if (active) setPhoto(res);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [cacheKey, name, city, category]);

  const { Icon, gradient } = getCategoryFallback(category);
  const showImage = Boolean(photo?.imageUrl) && !imgError;

  return (
    <div className={cn("relative shrink-0 overflow-hidden rounded-xl border border-white/70 bg-gradient-to-br", gradient, className)} title={photo?.attribution || name}>
      {showImage ? (
        <img
          src={photo.imageUrl}
          alt={name}
          decoding="async"
          fetchPriority="high"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon className="h-5 w-5 opacity-70" />
        </div>
      )}
    </div>
  );
}
