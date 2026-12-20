import { useEffect, useState } from "react";
import { Loader2, MapPin, Plus, Search, Star, X } from "lucide-react";
import { formatDistance, formatPriceLevel } from "../lib/utils.js";
import { PlacePhoto } from "./PlacePhoto.jsx";

export function SwapDrawer({ mode, tripId, city, destLat, destLng, targetItem, onClose, onSelectSwap, onAddPlace }) {
  const [alternatives, setAlternatives] = useState([]);
  const [loading, setLoading] = useState(mode === "swap");
  const [busyId, setBusyId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [customName, setCustomName] = useState("");
  const [customDuration, setCustomDuration] = useState(60);
  const [customSlot, setCustomSlot] = useState("activity");
  const [customNotes, setCustomNotes] = useState("");
  const [tab, setTab] = useState("search");

  useEffect(() => {
    if (mode !== "swap" || !targetItem) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/trips/${tripId}/items/${targetItem.id}/alternatives`)
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setAlternatives(d.alternatives ?? []); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [mode, tripId, targetItem]);

  useEffect(() => {
    if (mode !== "add") return;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/places/autocomplete?mode=place&q=${encodeURIComponent(searchQuery)}&lat=${destLat}&lng=${destLng}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.results ?? []);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [mode, searchQuery, destLat, destLng]);

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/20">
      <div className="glass-panel flex h-full w-full max-w-md flex-col rounded-l-3xl border-r-0">
        <div className="flex items-center justify-between border-b border-white/60 bg-white/25 px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-zinc-900">{mode === "swap" ? "Swap stop with a real alternative" : "Add a stop to this day"}</h2>
            {mode === "swap" && targetItem && <p className="text-xs text-zinc-500">Replacing <span className="font-medium text-zinc-800">{targetItem.displayName}</span></p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/70"><X className="h-4 w-4" /></button>
        </div>

        {mode === "swap" ? (
          <div className="flex-1 overflow-y-auto p-4">
            {loading ? (
              <div className="flex items-center justify-center py-12 text-xs text-zinc-500"><Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" />Finding nearby unused venues...</div>
            ) : alternatives.length === 0 ? (
              <div className="glass-card rounded-2xl p-5 text-center text-xs text-zinc-600">No unused alternatives remain in this city pool.</div>
            ) : (
              <div className="space-y-2.5">
                {alternatives.map((alt) => (
                  <button
                    key={alt.providerPlaceId}
                    type="button"
                    disabled={busyId !== null}
                    onClick={async () => { setBusyId(alt.providerPlaceId); await onSelectSwap(alt); setBusyId(null); }}
                    className="glass-card w-full rounded-2xl p-3.5 text-left disabled:opacity-60"
                  >
                    <div className="flex items-start gap-3">
                      <PlacePhoto name={alt.name} city={city} category={alt.category} className="h-20 w-24" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-zinc-900">{alt.name}</div>
                            <div className="mt-0.5 text-[11px] text-zinc-500 capitalize">{[alt.neighborhood, alt.category.replace(/_/g, " ")].filter(Boolean).join(" · ")}</div>
                          </div>
                          <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-600">{formatDistance(alt.distanceMeters)}</span>
                        </div>
                        {alt.description && <p className="mt-1 line-clamp-2 text-[11px] text-zinc-600">{alt.description}</p>}
                        <div className="mt-2 flex items-center gap-3 text-[11px] text-zinc-500">
                          {alt.rating != null && <span className="inline-flex items-center gap-0.5 font-medium text-zinc-700"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{alt.rating.toFixed(1)}</span>}
                          {alt.priceLevel != null && <span>{formatPriceLevel(alt.priceLevel)}</span>}
                          <span>{alt.typicalDurationMin} min</span>
                          {busyId === alt.providerPlaceId && <Loader2 className="ml-auto h-3.5 w-3.5 animate-spin text-teal-700" />}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex gap-1 border-b border-white/60 px-4 pt-3">
              <button type="button" onClick={() => setTab("search")} className={`border-b-2 px-3 pb-2 text-xs font-semibold ${tab === "search" ? "border-teal-700 text-teal-800" : "border-transparent text-zinc-500"}`}>Search real place</button>
              <button type="button" onClick={() => setTab("custom")} className={`border-b-2 px-3 pb-2 text-xs font-semibold ${tab === "custom" ? "border-teal-700 text-teal-800" : "border-transparent text-zinc-500"}`}>Custom stop / note</button>
            </div>
            {tab === "search" ? (
              <div className="flex-1 overflow-y-auto p-4">
                <div className="relative mb-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search cafes, museums, parks..." className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-xs outline-none" />
                </div>
                <div className="space-y-2">
                  {searchResults.map((p) => (
                    <button
                      key={p.placeId}
                      type="button"
                      disabled={busyId !== null}
                      onClick={async () => {
                        setBusyId(p.placeId);
                        await onAddPlace({
                          displayName: p.name, lat: p.lat, lng: p.lng, providerPlaceId: p.placeId,
                          category: p.category || "activity",
                          slotType: p.category?.includes("cafe") ? "cafe" : p.category?.includes("restaurant") ? "dinner" : "activity",
                          durationMin: 60, neighborhood: p.subtitle.split("·")[0]?.trim(),
                        });
                        setBusyId(null);
                      }}
                      className="glass-card flex w-full items-center justify-between rounded-2xl p-3 text-left"
                    >
                      <div><div className="text-xs font-semibold text-zinc-900">{p.name}</div><div className="text-[11px] text-zinc-500 capitalize">{p.subtitle}</div></div>
                      <Plus className="h-4 w-4 shrink-0 text-teal-700" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <form
                className="flex-1 space-y-4 overflow-y-auto p-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!customName.trim()) return;
                  setBusyId("custom");
                  await onAddPlace({ displayName: customName.trim(), lat: destLat, lng: destLng, providerPlaceId: null, category: "custom", slotType: customSlot, durationMin: customDuration, userNotes: customNotes });
                  setBusyId(null);
                }}
              >
                <input required value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Stop title (e.g., Sunset viewpoint)" className="glass-input w-full rounded-xl px-3 py-2.5 text-xs outline-none" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={customSlot} onChange={(e) => setCustomSlot(e.target.value)} className="glass-input w-full rounded-xl px-2.5 py-2 text-xs">
                    <option value="activity">Activity</option>
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="cafe">Cafe</option>
                    <option value="nightlife">Nightlife</option>
                    <option value="custom">Custom</option>
                  </select>
                  <input type="number" min={15} max={480} step={15} value={customDuration} onChange={(e) => setCustomDuration(Number(e.target.value) || 60)} className="glass-input w-full rounded-xl px-3 py-2 text-xs" />
                </div>
                <textarea rows={3} value={customNotes} onChange={(e) => setCustomNotes(e.target.value)} placeholder="Booking ref, tips, reminders..." className="glass-input w-full rounded-xl px-3 py-2 text-xs outline-none" />
                <div className="flex items-center gap-1.5 rounded-lg bg-white/50 p-2.5 text-[11px] text-zinc-600"><MapPin className="h-3.5 w-3.5 shrink-0" />Custom stops are locked automatically.</div>
                <button type="submit" disabled={busyId !== null} className="glass-btn-primary w-full rounded-xl py-2.5 text-xs font-semibold text-white">{busyId === "custom" ? "Adding..." : "Add custom stop"}</button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
