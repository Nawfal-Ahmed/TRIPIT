import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { MapPin } from "lucide-react";
import { createDayColor, formatTime12h } from "../lib/utils.js";
import { fetchPlacePhoto, getCachedPlacePhoto, subscribePlacePhoto } from "./PlacePhoto.jsx";

export function mapStopsFromItems(dayNumber, items) {
  return items.map((item, idx) => ({
    id: item.id,
    dayNumber,
    orderIndex: idx + 1,
    displayName: item.displayName,
    lat: item.lat,
    lng: item.lng,
    category: item.category,
    startTime: item.startTime,
    neighborhood: item.neighborhood,
  }));
}

export function ItineraryMap({ center, city = "", stops, activeStopId, onSelectStop, showAllDays = false }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());
  const popupRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: "https://tiles.openfreemap.org/styles/liberty",
        center: [center.lng, center.lat],
        zoom: 12.2,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      map.on("load", () => setMapReady(true));
      map.on("error", () => setMapReady((prev) => { if (!prev) setMapError(true); return prev; }));
      mapRef.current = map;

      const observer = new ResizeObserver(() => map.resize());
      observer.observe(containerRef.current);
      return () => {
        observer.disconnect();
        markersRef.current.forEach(({ marker }) => marker.remove());
        markersRef.current.clear();
        popupRef.current?.remove();
        mapRef.current?.remove();
        mapRef.current = null;
        setMapReady(false);
      };
    } catch {
      setMapError(true);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;

    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    const byDay = new Map();
    for (const s of stops) {
      const list = byDay.get(s.dayNumber) ?? [];
      list.push(s);
      byDay.set(s.dayNumber, list);
    }

    const unsubs = [];
    for (const stop of stops) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `tripit-pin${stop.id === activeStopId ? " tripit-pin--active" : ""}`;
      const badge = document.createElement("span");
      badge.className = "tripit-pin__badge";
      badge.style.backgroundColor = createDayColor(stop.dayNumber);
      badge.textContent = showAllDays ? `${stop.dayNumber}.${stop.orderIndex}` : String(stop.orderIndex);
      el.appendChild(badge);

      const attachPhoto = (imageUrl) => {
        if (!imageUrl || cancelled || el.querySelector(".tripit-pin__photo")) return;
        const img = document.createElement("img");
        img.className = "tripit-pin__photo";
        img.src = imageUrl;
        img.alt = stop.displayName;
        img.decoding = "async";
        img.referrerPolicy = "no-referrer";
        img.onerror = () => {
          img.remove();
          el.classList.remove("tripit-pin--has-photo");
        };
        el.insertBefore(img, badge);
        el.classList.add("tripit-pin--has-photo");
      };

      const cached = getCachedPlacePhoto(stop.displayName, city, stop.category);
      if (cached?.imageUrl) attachPhoto(cached.imageUrl);
      else {
        unsubs.push(subscribePlacePhoto(stop.displayName, city, stop.category, (r) => attachPhoto(r?.imageUrl)));
        if (!cached) fetchPlacePhoto(stop.displayName, city, stop.category).then((r) => attachPhoto(r.imageUrl));
      }

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectStop?.(stop.id);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([stop.lng, stop.lat]).addTo(map);
      markersRef.current.set(stop.id, { marker, el });
    }

    if (mapReady && map.isStyleLoaded()) {
      const features = Array.from(byDay.entries())
        .filter(([, dayStops]) => dayStops.length >= 2)
        .map(([dayNumber, dayStops]) => ({
          type: "Feature",
          properties: { color: createDayColor(dayNumber) },
          geometry: { type: "LineString", coordinates: dayStops.map((s) => [s.lng, s.lat]) },
        }));
      const data = { type: "FeatureCollection", features };
      const existing = map.getSource("tripit-routes");
      if (existing) existing.setData(data);
      else {
        map.addSource("tripit-routes", { type: "geojson", data });
        map.addLayer({
          id: "tripit-routes-line",
          type: "line",
          source: "tripit-routes",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": ["get", "color"], "line-width": 3, "line-opacity": 0.72, "line-dasharray": [2, 1.5] },
        });
      }
    }

    if (stops.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      for (const s of stops) bounds.extend([s.lng, s.lat]);
      map.fitBounds(bounds, { padding: 70, maxZoom: 14.5, duration: 500 });
    } else {
      map.easeTo({ center: [center.lng, center.lat], zoom: 12, duration: 400 });
    }
    return () => {
      cancelled = true;
      for (const unsub of unsubs) unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops, city, mapReady, showAllDays, center.lat, center.lng, onSelectStop]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach(({ el }, id) => el.classList.toggle("tripit-pin--active", id === activeStopId));
    popupRef.current?.remove();
    if (!activeStopId) return;
    const stop = stops.find((s) => s.id === activeStopId);
    if (!stop) return;

    const popupNode = document.createElement("div");
    popupNode.style.display = "flex";
    popupNode.style.alignItems = "center";
    popupNode.style.gap = "10px";
    const cachedPhoto = getCachedPlacePhoto(stop.displayName, city, stop.category);
    if (cachedPhoto?.imageUrl) {
      const thumb = document.createElement("img");
      thumb.src = cachedPhoto.imageUrl;
      thumb.alt = stop.displayName;
      thumb.referrerPolicy = "no-referrer";
      thumb.style.cssText = "width:64px;height:64px;border-radius:12px;object-fit:cover;flex-shrink:0";
      popupNode.appendChild(thumb);
    }
    const textWrap = document.createElement("div");
    textWrap.className = "space-y-0.5";
    const meta = document.createElement("div");
    meta.className = "text-[11px] font-semibold uppercase tracking-wide";
    meta.style.color = createDayColor(stop.dayNumber);
    meta.textContent = `Day ${stop.dayNumber} · ${formatTime12h(stop.startTime)}`;
    const title = document.createElement("div");
    title.className = "text-xs font-semibold text-zinc-900";
    title.textContent = stop.displayName;
    const sub = document.createElement("div");
    sub.className = "text-[11px] text-zinc-500 capitalize";
    sub.textContent = [stop.neighborhood, stop.category.replace(/_/g, " ")].filter(Boolean).join(" · ");
    textWrap.append(meta, title, sub);
    popupNode.appendChild(textWrap);

    popupRef.current = new maplibregl.Popup({ offset: 74, closeButton: false }).setLngLat([stop.lng, stop.lat]).setDOMContent(popupNode).addTo(map);
  }, [activeStopId, stops, city]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-zinc-100">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      {mapError && !mapReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-50 p-6 text-center">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600"><MapPin className="h-5 w-5" /></div>
          <p className="text-sm font-semibold text-zinc-800">Map tiles unavailable offline</p>
        </div>
      )}
      {stops.length > 0 && (
        <div className="glass-pill pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium text-zinc-700">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: createDayColor(stops[0].dayNumber) }} />
          {showAllDays ? `${stops.length} total stops` : `Day ${stops[0].dayNumber} · ${stops.length} stops`}
        </div>
      )}
    </div>
  );
}
