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

function approxKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function ItineraryMap({
  center,
  city = "",
  stops,
  activeStopId,
  onSelectStop,
  showAllDays = false,
  stayMode = false,
  stayOptions = [],
  chosenBaseName = "",
  onSelectStayOption,
}) {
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

    if (stayMode) {
      // Uncluttered Stay mode: subtle dots for visiting sites + crisp pill pins for stay base options
      for (const stop of stops) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = `tripit-stay-dot${stop.id === activeStopId ? " tripit-stay-dot--active" : ""}`;
        el.style.backgroundColor = createDayColor(stop.dayNumber);
        el.textContent = String(stop.orderIndex);
        el.title = `Day ${stop.dayNumber}: ${stop.displayName}`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          onSelectStop?.(stop.id);
        });
        const marker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([stop.lng, stop.lat]).addTo(map);
        markersRef.current.set(stop.id, { marker, el, isStayDot: true });
      }

      const normChosen = String(chosenBaseName || "").trim().toLowerCase();
      let chosenOpt = null;

      for (const opt of stayOptions) {
        const isChosen = Boolean(normChosen && opt.name.toLowerCase() === normChosen);
        if (isChosen) chosenOpt = opt;
        const el = document.createElement("button");
        el.type = "button";
        el.className = isChosen ? "tripit-stay-chosen" : "tripit-stay-option";
        if (isChosen) {
          el.innerHTML = `<span style="font-size:12px;line-height:1">★</span><span>${opt.name}</span>`;
        } else {
          const dot = document.createElement("span");
          dot.className = "tripit-stay-option__dot";
          const lbl = document.createElement("span");
          lbl.textContent = `${opt.name} · ${opt.count}`;
          el.append(dot, lbl);
        }
        el.title = isChosen
          ? `Chosen base: ${opt.name} (${opt.avgDistKm != null ? `~${opt.avgDistKm.toFixed(1)} km avg to sites` : `${opt.count} stops`})`
          : `Click to set ${opt.name} as base (${opt.avgDistKm != null ? `~${opt.avgDistKm.toFixed(1)} km avg to sites` : `${opt.count} stops`})`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          onSelectStayOption?.(opt);
          popupRef.current?.remove();
          const wrap = document.createElement("div");
          wrap.className = "space-y-0.5";
          const tag = document.createElement("div");
          tag.className = "text-[10px] font-bold uppercase tracking-wide";
          tag.style.color = "#0f766e";
          tag.textContent = isChosen ? "Chosen overnight base" : "Set as overnight base";
          const nm = document.createElement("div");
          nm.className = "text-xs font-bold text-zinc-900";
          nm.textContent = opt.name;
          const info = document.createElement("div");
          info.className = "text-[11px] text-zinc-600";
          info.textContent = [
            `${opt.count} nearby stop${opt.count === 1 ? "" : "s"}`,
            opt.avgDistKm != null ? `~${opt.avgDistKm.toFixed(1)} km avg to sites` : null,
          ].filter(Boolean).join(" · ");
          wrap.append(tag, nm, info);
          popupRef.current = new maplibregl.Popup({ offset: 22, closeButton: false })
            .setLngLat([opt.lng, opt.lat])
            .setDOMContent(wrap)
            .addTo(map);
        });
        const marker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([opt.lng, opt.lat]).addTo(map);
        markersRef.current.set(`stay_${opt.name}`, { marker, el, isStayOpt: true });
      }

      if (mapReady && map.isStyleLoaded()) {
        const features = [];
        if (chosenOpt && stops.length > 0) {
          // Subtle proximity spokes from chosen base to the 6 closest visiting sites
          const nearest = [...stops]
            .map((s) => ({ s, km: approxKm(chosenOpt.lat, chosenOpt.lng, s.lat, s.lng) }))
            .sort((a, b) => a.km - b.km)
            .slice(0, 6);
          for (const { s } of nearest) {
            features.push({
              type: "Feature",
              properties: { color: "#0f766e" },
              geometry: { type: "LineString", coordinates: [[chosenOpt.lng, chosenOpt.lat], [s.lng, s.lat]] },
            });
          }
        }
        const data = { type: "FeatureCollection", features };
        const existing = map.getSource("tripit-routes");
        if (existing) {
          existing.setData(data);
          map.setPaintProperty("tripit-routes-line", "line-width", 2);
          map.setPaintProperty("tripit-routes-line", "line-opacity", 0.42);
        } else {
          map.addSource("tripit-routes", { type: "geojson", data });
          map.addLayer({
            id: "tripit-routes-line",
            type: "line",
            source: "tripit-routes",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": ["get", "color"], "line-width": 2, "line-opacity": 0.42, "line-dasharray": [2, 2] },
          });
        }
      }

      // Smart zoom: focus near the chosen base + options + visiting sites
      const bounds = new maplibregl.LngLatBounds();
      let hasPoints = false;
      if (chosenOpt) {
        bounds.extend([chosenOpt.lng, chosenOpt.lat]);
        hasPoints = true;
        // Include options + closest sites so user sees closeness clearly
        for (const opt of stayOptions) {
          if (approxKm(chosenOpt.lat, chosenOpt.lng, opt.lat, opt.lng) <= 25) bounds.extend([opt.lng, opt.lat]);
        }
        const nearSites = [...stops]
          .map((s) => ({ s, km: approxKm(chosenOpt.lat, chosenOpt.lng, s.lat, s.lng) }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 8);
        for (const { s } of nearSites) bounds.extend([s.lng, s.lat]);
      } else {
        for (const opt of stayOptions) { bounds.extend([opt.lng, opt.lat]); hasPoints = true; }
        for (const s of stops) { bounds.extend([s.lng, s.lat]); hasPoints = true; }
      }
      if (hasPoints) {
        map.fitBounds(bounds, { padding: 80, maxZoom: 14, duration: 500 });
      } else {
        map.easeTo({ center: [center.lng, center.lat], zoom: 12.2, duration: 400 });
      }

      return () => { cancelled = true; };
    }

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
          properties: { color: createDayColor(dayNumber), isTransfer: false },
          geometry: { type: "LineString", coordinates: dayStops.map((s) => [s.lng, s.lat]) },
        }));
      if (showAllDays) {
        const orderedDays = Array.from(byDay.entries()).sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < orderedDays.length - 1; i++) {
          const prevStops = orderedDays[i][1];
          const nextStops = orderedDays[i + 1][1];
          if (!prevStops.length || !nextStops.length) continue;
          const a = prevStops[prevStops.length - 1];
          const b = nextStops[0];
          const approxDistDeg = Math.hypot(a.lat - b.lat, a.lng - b.lng);
          if (approxDistDeg > 0.25) {
            features.push({
              type: "Feature",
              properties: { color: "#d97706", isTransfer: true },
              geometry: { type: "LineString", coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
            });
          }
        }
      }
      const data = { type: "FeatureCollection", features };
      const existing = map.getSource("tripit-routes");
      if (existing) {
        existing.setData(data);
        map.setPaintProperty("tripit-routes-line", "line-width", 3);
        map.setPaintProperty("tripit-routes-line", "line-opacity", 0.78);
      } else {
        map.addSource("tripit-routes", { type: "geojson", data });
        map.addLayer({
          id: "tripit-routes-line",
          type: "line",
          source: "tripit-routes",
          layout: { "line-join": "round", "line-cap": "round" },
          paint: { "line-color": ["get", "color"], "line-width": 3, "line-opacity": 0.78, "line-dasharray": [2, 1.5] },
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
  }, [stops, city, mapReady, showAllDays, stayMode, stayOptions, chosenBaseName, center.lat, center.lng, onSelectStop, onSelectStayOption]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach(({ el, isStayDot, isStayOpt }, id) => {
      if (isStayOpt) return;
      el.classList.toggle(isStayDot ? "tripit-stay-dot--active" : "tripit-pin--active", id === activeStopId);
    });
    popupRef.current?.remove();
    if (!activeStopId) return;
    const stop = stops.find((s) => s.id === activeStopId);
    if (!stop) return;

    const popupNode = document.createElement("div");
    popupNode.style.display = "flex";
    popupNode.style.alignItems = "center";
    popupNode.style.gap = "10px";
    if (!stayMode) {
      const cachedPhoto = getCachedPlacePhoto(stop.displayName, city, stop.category);
      if (cachedPhoto?.imageUrl) {
        const thumb = document.createElement("img");
        thumb.src = cachedPhoto.imageUrl;
        thumb.alt = stop.displayName;
        thumb.referrerPolicy = "no-referrer";
        thumb.style.cssText = "width:64px;height:64px;border-radius:12px;object-fit:cover;flex-shrink:0";
        popupNode.appendChild(thumb);
      }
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
    let distSuffix = "";
    if (stayMode && chosenBaseName) {
      const opt = stayOptions.find((o) => o.name.toLowerCase() === chosenBaseName.toLowerCase());
      if (opt) distSuffix = ` · ~${approxKm(opt.lat, opt.lng, stop.lat, stop.lng).toFixed(1)} km from base`;
    }
    sub.textContent = [stop.neighborhood, stop.category.replace(/_/g, " ")].filter(Boolean).join(" · ") + distSuffix;
    textWrap.append(meta, title, sub);
    popupNode.appendChild(textWrap);

    popupRef.current = new maplibregl.Popup({ offset: stayMode ? 18 : 74, closeButton: false }).setLngLat([stop.lng, stop.lat]).setDOMContent(popupNode).addTo(map);
  }, [activeStopId, stops, city, stayMode, chosenBaseName, stayOptions]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-zinc-100">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      {mapError && !mapReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-50 p-6 text-center">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-200/80 text-zinc-600"><MapPin className="h-5 w-5" /></div>
          <p className="text-sm font-semibold text-zinc-800">Map tiles unavailable offline</p>
        </div>
      )}
      {stayMode ? (
        <div className="glass-pill pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-zinc-700">
          <span className="inline-flex items-center gap-1"><span className="text-teal-700 font-bold">★</span>Chosen base</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-teal-700/70" />Stay option</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-600" />Visiting site</span>
        </div>
      ) : stops.length > 0 && (
        <div className="glass-pill pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium text-zinc-700">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: createDayColor(stops[0].dayNumber) }} />
          {showAllDays ? `${stops.length} total stops` : `Day ${stops[0].dayNumber} · ${stops.length} stops`}
        </div>
      )}
    </div>
  );
}
