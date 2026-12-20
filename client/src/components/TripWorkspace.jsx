import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle, ArrowLeft, ArrowLeftRight, BedDouble, Bus, Car, Check, Clock,
  Download, ExternalLink, Footprints, GripVertical, Landmark, List, Loader2, Lock,
  Map as MapIcon, MapPin, Plus, RefreshCw, Route, Share2, Star, Trash2, Unlock, Utensils,
} from "lucide-react";
import { buildGoogleMapsDayRouteUrl, cn, createDayColor, formatDateRange, formatDistance, formatPriceLevel, formatShortDate, formatTime12h } from "../lib/utils.js";
import { Navbar } from "./Navbar.jsx";
import { GenerationProgress } from "./GenerationProgress.jsx";
import { ItineraryMap, mapStopsFromItems } from "./ItineraryMap.jsx";
import { SwapDrawer } from "./SwapDrawer.jsx";
import { ShareExportModal } from "./ShareExportModal.jsx";
import { PlacePhoto, prefetchPlacePhotos } from "./PlacePhoto.jsx";

const SLOT_BADGES = {
  breakfast: { label: "Breakfast", className: "bg-amber-50 text-amber-800 border-amber-200" },
  lunch: { label: "Lunch", className: "bg-orange-50 text-orange-800 border-orange-200" },
  dinner: { label: "Dinner", className: "bg-rose-50 text-rose-800 border-rose-200" },
  cafe: { label: "Cafe", className: "bg-stone-100 text-stone-700 border-stone-200" },
  activity: { label: "Stop", className: "bg-teal-50 text-teal-800 border-teal-200" },
  nightlife: { label: "Nightlife", className: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  custom: { label: "Custom", className: "bg-zinc-100 text-zinc-700 border-zinc-200" },
};
const FOOD_SLOTS = new Set(["breakfast", "lunch", "dinner", "cafe", "nightlife"]);
const FOOD_CATEGORIES = ["restaurant", "cafe", "bakery", "food_market", "bar", "nightlife", "ramen", "bistro"];
const STAY_CATEGORIES = ["hotel", "stay", "lodging", "hostel", "resort", "airbnb", "check_in", "accommodation"];

function isFoodItem(item) {
  return FOOD_SLOTS.has(item.slotType) || FOOD_CATEGORIES.some((k) => String(item.category || "").toLowerCase().includes(k));
}
function isStayItem(item) {
  const c = String(item.category || "").toLowerCase();
  const n = String(item.displayName || "").toLowerCase();
  return STAY_CATEGORIES.some((k) => c.includes(k)) || n.includes("check in to hotel") || n.includes("check-in");
}
function isVisitingSite(item) {
  return !isFoodItem(item) && !isStayItem(item);
}

function SortableStopCard({ item, city, index, dayColor, active, onFocus, onToggleLock, onOpenSwap, onDelete, onUpdateField }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(item.userNotes || "");
  useEffect(() => { setNoteDraft(item.userNotes || ""); }, [item.userNotes]);
  const slotBadge = SLOT_BADGES[item.slotType] ?? SLOT_BADGES.activity;

  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn(isDragging && "z-30 opacity-90")}>
      <div onClick={onFocus} className={cn("print-card group rounded-2xl p-3.5", active ? "glass-card-active ring-2 ring-teal-500/25" : "glass-card")}>
        <div className="flex items-start gap-2.5">
          <div className="flex flex-col items-center gap-1 pt-0.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-sm" style={{ backgroundColor: dayColor }}>{index + 1}</span>
            <button type="button" {...attributes} {...listeners} onClick={(e) => e.stopPropagation()} className="no-print cursor-grab rounded p-0.5 text-zinc-300 hover:bg-zinc-100 hover:text-zinc-600"><GripVertical className="h-4 w-4" /></button>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-zinc-700">{formatTime12h(item.startTime)}</span>
                <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", slotBadge.className)}>{slotBadge.label}</span>
                {item.isLocked && <span className="inline-flex items-center gap-0.5 rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-white"><Lock className="h-2.5 w-2.5" />Locked</span>}
              </div>
              <div className="no-print flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={onToggleLock} className={cn("rounded-lg p-1.5", item.isLocked ? "text-zinc-900 hover:bg-zinc-100" : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800")}>{item.isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}</button>
                <button type="button" onClick={onOpenSwap} className="rounded-lg p-1.5 text-zinc-400 hover:bg-teal-50 hover:text-teal-700"><ArrowLeftRight className="h-3.5 w-3.5" /></button>
                {item.mapsUrl && <a href={item.mapsUrl} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"><ExternalLink className="h-3.5 w-3.5" /></a>}
                <button type="button" onClick={onDelete} className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
            <div className="mt-1.5 flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-zinc-900">{item.displayName}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-500">
                  {item.neighborhood && <span>{item.neighborhood}</span>}
                  {item.rating != null && <span className="inline-flex items-center gap-0.5 font-medium text-zinc-700"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{item.rating.toFixed(1)}</span>}
                  {item.priceLevel != null && <span>{formatPriceLevel(item.priceLevel)}</span>}
                  {item.estimatedCostUsd != null && item.estimatedCostUsd > 0 && <span>~${Math.round(item.estimatedCostUsd)}</span>}
                  <span className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <Clock className="h-3 w-3" />
                    <select value={item.durationMin} onChange={(e) => onUpdateField({ durationMin: Number(e.target.value) })} className="rounded bg-transparent text-[11px] font-medium text-zinc-600 outline-none">
                      {[30, 45, 60, 75, 90, 105, 120, 150, 180].map((m) => <option key={m} value={m}>{m} min</option>)}
                    </select>
                  </span>
                </div>
              </div>
              <PlacePhoto name={item.displayName} city={city} category={item.category} className="h-20 w-24" />
            </div>
            {item.rationale && <p className="mt-2 text-xs leading-relaxed text-zinc-600">{item.rationale}</p>}
            {item.warnings?.length > 0 && (
              <div className="mt-2 space-y-1">
                {item.warnings.map((w, wi) => (
                  <div key={`${w.code}-${wi}`} className={cn("flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px]", w.severity === "error" ? "bg-rose-50 text-rose-700" : w.severity === "warning" ? "bg-amber-50 text-amber-800" : "bg-zinc-50 text-zinc-600")}>
                    <AlertTriangle className="h-3 w-3 shrink-0" /><span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-2" onClick={(e) => e.stopPropagation()}>
              {editingNote ? (
                <div className="flex items-center gap-1.5">
                  <input autoFocus value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { onUpdateField({ userNotes: noteDraft }); setEditingNote(false); } }} placeholder="Add note..." className="flex-1 rounded-lg border border-teal-400 bg-teal-50/30 px-2 py-1 text-[11px] outline-none" />
                  <button type="button" onClick={() => { onUpdateField({ userNotes: noteDraft }); setEditingNote(false); }} className="rounded-lg bg-teal-700 px-2 py-1 text-[11px] font-semibold text-white"><Check className="h-3 w-3" /></button>
                </div>
              ) : item.userNotes ? (
                <button type="button" onClick={() => setEditingNote(true)} className="text-left text-[11px] italic text-zinc-500">Note: {item.userNotes}</button>
              ) : (
                <button type="button" onClick={() => setEditingNote(true)} className="no-print text-[11px] font-medium text-zinc-400 hover:text-teal-700">+ Add note</button>
              )}
            </div>
          </div>
        </div>
      </div>
      {item.travelToNextMin != null && (
        <div className="my-1.5 ml-5 flex items-center gap-2 border-l-2 border-dashed border-zinc-300/80 pl-4 py-0.5 text-[11px] text-zinc-500">
          <Footprints className="h-3 w-3 text-zinc-400" /><span className="font-mono">{item.travelToNextMin} min</span><span>·</span><span>{formatDistance(item.travelToNextMeters)} to next stop</span>
        </div>
      )}
    </div>
  );
}

export function TripWorkspace({ initialTrip }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const shouldAutoGenerate = searchParams.get("generate") === "1";

  const [trip, setTrip] = useState(initialTrip);
  const [generating, setGenerating] = useState(shouldAutoGenerate || initialTrip.status === "draft");
  const [genEvent, setGenEvent] = useState(null);
  const [genError, setGenError] = useState(null);

  const [view, setView] = useState("timeline");
  const [activeDayId, setActiveDayId] = useState(initialTrip.days[0]?.id ?? "");
  const [showAllDaysOnMap, setShowAllDaysOnMap] = useState(false);
  const [activeStopId, setActiveStopId] = useState(null);
  const [mobilePane, setMobilePane] = useState("timeline");
  const [regenDayBusy, setRegenDayBusy] = useState(false);
  const [swapState, setSwapState] = useState(null);
  const [modalTab, setModalTab] = useState(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(initialTrip.title);
  const [lodgingDraft, setLodgingDraft] = useState(initialTrip.constraints?.lodgingArea || "");
  const [savingLodging, setSavingLodging] = useState(false);
  const [savedLodgingToast, setSavedLodgingToast] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const startGeneration = useCallback(async () => {
    setGenerating(true);
    setGenError(null);
    setGenEvent({ stage: "normalize", message: "Starting curation pipeline", progress: 6 });
    try {
      const res = await fetch(`/api/trips/${trip.id}/generate`, { method: "POST", headers: { Accept: "text/event-stream" } });
      if (!res.ok || !res.body) throw new Error(await res.text() || "Generation failed");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const payload = JSON.parse(line.slice(5).trim());
          setGenEvent(payload);
          if (payload.stage === "done" && payload.trip) {
            setTrip(payload.trip);
            setTitleDraft(payload.trip.title);
            setActiveDayId(payload.trip.days[0]?.id ?? "");
            setGenerating(false);
            if (shouldAutoGenerate) navigate(`/trips/${trip.id}`, { replace: true });
          } else if (payload.stage === "error") setGenError(payload.error || payload.message);
        }
      }
    } catch (err) {
      setGenError(err.message);
    }
  }, [trip.id, navigate, shouldAutoGenerate]);

  useEffect(() => {
    if (shouldAutoGenerate || initialTrip.days.every((d) => d.items.length === 0)) void startGeneration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeDay = trip.days.find((d) => d.id === activeDayId) ?? trip.days[0];
  const dayColor = activeDay ? createDayColor(activeDay.dayNumber) : "#0f766e";
  const activeDaySites = useMemo(() => (activeDay ? activeDay.items.filter(isVisitingSite) : []), [activeDay]);
  const foodByDay = useMemo(() => trip.days.map((d) => ({ day: d, items: d.items.filter(isFoodItem) })).filter((g) => g.items.length > 0), [trip.days]);
  const sitesByDay = useMemo(() => trip.days.map((d) => ({ day: d, items: d.items.filter(isVisitingSite) })).filter((g) => g.items.length > 0), [trip.days]);
  const neighborhoodStats = useMemo(() => {
    const map = new Map();
    for (const d of trip.days) {
      for (const item of d.items) {
        const key = item.neighborhood || d.neighborhood || trip.destinationName.split(",")[0];
        const curr = map.get(key) ?? { name: key, count: 0, days: new Set() };
        curr.count += 1;
        curr.days.add(d.dayNumber);
        map.set(key, curr);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [trip.days, trip.destinationName]);

  const totalFoodSpend = useMemo(() => foodByDay.flatMap((g) => g.items).reduce((s, i) => s + (i.estimatedCostUsd ?? 0), 0), [foodByDay]);

  useEffect(() => {
    if (!trip?.days?.length || generating) return;
    const city = trip.destinationName;
    const activeItems = (activeDay?.items ?? []).map((it) => ({ name: it.displayName, city, category: it.category }));
    const restItems = trip.days
      .filter((d) => d.id !== activeDay?.id)
      .flatMap((d) => d.items.map((it) => ({ name: it.displayName, city, category: it.category })));
    if (activeItems.length > 0) void prefetchPlacePhotos(activeItems);
    if (restItems.length > 0) {
      const t = setTimeout(() => { void prefetchPlacePhotos(restItems); }, 120);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [trip?.days, trip?.destinationName, activeDay?.id, generating]);
  const totalTransitStats = useMemo(() => {
    const items = trip.days.flatMap((d) => d.items);
    return { minutes: items.reduce((s, i) => s + (i.travelToNextMin ?? 0), 0), meters: items.reduce((s, i) => s + (i.travelToNextMeters ?? 0), 0), legs: items.filter((i) => i.travelToNextMin != null).length };
  }, [trip.days]);

  const mapStops = useMemo(() => {
    if (view === "food") return foodByDay.flatMap((g) => mapStopsFromItems(g.day.dayNumber, g.items));
    if (view === "stay" || view === "travel") return trip.days.flatMap((d) => mapStopsFromItems(d.dayNumber, d.items));
    if (showAllDaysOnMap) return sitesByDay.flatMap((g) => mapStopsFromItems(g.day.dayNumber, g.items));
    return activeDay ? mapStopsFromItems(activeDay.dayNumber, activeDaySites) : [];
  }, [view, foodByDay, sitesByDay, activeDaySites, showAllDaysOnMap, trip.days, activeDay]);

  const totalFoodCount = foodByDay.reduce((s, g) => s + g.items.length, 0);
  const totalSitesCount = sitesByDay.reduce((s, g) => s + g.items.length, 0);
  const activeDayRouteUrl = activeDay ? buildGoogleMapsDayRouteUrl(activeDaySites.map((i) => ({ name: i.displayName, lat: i.lat, lng: i.lng }))) : null;

  async function handleSaveTitle() {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === trip.title) { setTitleDraft(trip.title); return; }
    const res = await fetch(`/api/trips/${trip.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: trimmed }) });
    if (res.ok) setTrip((await res.json()).trip);
  }

  async function handleSaveLodging(area) {
    setSavingLodging(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ constraints: { lodgingArea: area } }) });
      if (res.ok) {
        setTrip((await res.json()).trip);
        setLodgingDraft(area);
        setSavedLodgingToast(true);
        setTimeout(() => setSavedLodgingToast(false), 1800);
      }
    } finally { setSavingLodging(false); }
  }

  async function handleUpdateTravelMode(mode) {
    const res = await fetch(`/api/trips/${trip.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ constraints: { travelMode: mode } }) });
    if (res.ok) setTrip((await res.json()).trip);
  }

  async function handleDragEnd(event) {
    if (!activeDay) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activeDaySites.findIndex((i) => i.id === active.id);
    const newIndex = activeDaySites.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reorderedSites = arrayMove(activeDaySites, oldIndex, newIndex);
    let ptr = 0;
    const merged = activeDay.items.map((item) => (isVisitingSite(item) ? reorderedSites[ptr++] : item));
    setTrip((prev) => ({ ...prev, days: prev.days.map((d) => (d.id === activeDay.id ? { ...d, items: merged } : d)) }));
    const res = await fetch(`/api/trips/${trip.id}/items/reorder`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ days: [{ dayId: activeDay.id, itemIds: merged.map((i) => i.id) }] }) });
    if (res.ok) setTrip((await res.json()).trip);
  }

  async function handleUpdateItem(itemId, patch) {
    const res = await fetch(`/api/trips/${trip.id}/items/${itemId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    if (res.ok) setTrip((await res.json()).trip);
  }

  async function handleDeleteItem(itemId) {
    const res = await fetch(`/api/trips/${trip.id}/items/${itemId}`, { method: "DELETE" });
    if (res.ok) { setTrip((await res.json()).trip); if (activeStopId === itemId) setActiveStopId(null); }
  }

  async function handleRegenerateDay() {
    if (!activeDay) return;
    setRegenDayBusy(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/days/${activeDay.id}/regenerate`, { method: "POST" });
      if (res.ok) setTrip((await res.json()).trip);
    } finally { setRegenDayBusy(false); }
  }

  async function handleSwapConfirm(candidate) {
    if (!swapState?.item) return;
    await handleUpdateItem(swapState.item.id, {
      providerPlaceId: candidate.providerPlaceId, displayName: candidate.name, lat: candidate.lat, lng: candidate.lng,
      category: candidate.category, neighborhood: candidate.neighborhood ?? null, address: candidate.address ?? null,
      mapsUrl: candidate.mapsUrl ?? null, priceLevel: candidate.priceLevel ?? null, estimatedCostUsd: candidate.estimatedCostUsd ?? null,
      rating: candidate.rating ?? null, durationMin: candidate.typicalDurationMin,
      rationale: candidate.description || `Swapped in — well-rated ${candidate.category.replace(/_/g, " ")}.`,
      source: "user", isLocked: true,
    });
    setSwapState(null);
  }

  async function handleAddStop(place) {
    if (!activeDay) return;
    const res = await fetch(`/api/trips/${trip.id}/items`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dayId: activeDay.id, ...place, isLocked: true, source: "user" }) });
    if (res.ok) setTrip((await res.json()).trip);
    setSwapState(null);
  }

  const provenanceLabel = trip.dataSource === "demo" ? `Demo · ${trip.curatorSource === "deterministic" ? "Geo-Cluster" : trip.curatorSource}` : `${trip.dataSource} · ${trip.curatorSource}`;

  if (generating) {
    return (
      <div className="min-h-screen bg-transparent">
        <Navbar dataSourceBadge={provenanceLabel} />
        <GenerationProgress destinationName={trip.destinationName} event={genEvent} error={genError} onRetry={startGeneration} />
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-transparent print:h-auto print:overflow-visible">
      <Navbar
        fullWidth
        dataSourceBadge={provenanceLabel}
        rightSlot={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setModalTab("export")} className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-white/80"><Download className="h-3.5 w-3.5" /><span className="hidden sm:inline">Export</span></button>
            <button type="button" onClick={() => setModalTab("share")} className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"><Share2 className="h-3.5 w-3.5" />Share</button>
          </div>
        }
      />

      <div className="glass-pane no-print shrink-0 border-b border-white/60">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/70 hover:text-zinc-900"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="min-w-0">
              {editingTitle ? (
                <input autoFocus value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} onBlur={handleSaveTitle} onKeyDown={(e) => { if (e.key === "Enter") handleSaveTitle(); }} className="rounded border border-teal-400 bg-white px-1.5 py-0.5 text-base font-bold outline-none" />
              ) : (
                <h1 onClick={() => setEditingTitle(true)} className="cursor-pointer truncate text-base font-bold text-zinc-900 hover:text-teal-800">{trip.title}</h1>
              )}
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500">
                <span>{trip.destinationName}</span>
                {trip.constraints?.preferredStates?.length > 0 && <><span>·</span><span className="font-medium text-teal-700">{trip.constraints.preferredStates.join(", ")}</span></>}
                <span>·</span><span className="font-mono">{formatDateRange(trip.startDate, trip.endDate)}</span>
                <span>·</span><span className="capitalize">{trip.budgetTier}</span>
                <span>·</span><span className="capitalize">{trip.pace}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <nav className="glass-pill hidden items-center gap-0.5 rounded-xl p-1 md:flex">
              {[
                { id: "timeline", label: "Itinerary", icon: Landmark, count: totalSitesCount },
                { id: "food", label: "Food", icon: Utensils, count: totalFoodCount },
                { id: "stay", label: "Stay", icon: BedDouble, count: null },
                { id: "travel", label: "Travel", icon: Route, count: totalTransitStats.legs },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = view === tab.id;
                return (
                  <button key={tab.id} type="button" onClick={() => { setView(tab.id); setActiveStopId(null); }} className={cn("inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors", active ? "bg-teal-700 text-white" : "text-zinc-600 hover:bg-white/75")}>
                    <Icon className="h-3.5 w-3.5" />{tab.label}
                    {tab.count != null && <span className={cn("rounded-full px-1.5 font-mono text-[10px]", active ? "bg-white/20 text-white" : "bg-zinc-200/70 text-zinc-600")}>{tab.count}</span>}
                  </button>
                );
              })}
            </nav>
            <div className="glass-pill flex rounded-lg p-0.5 lg:hidden">
              <button type="button" onClick={() => setMobilePane("timeline")} className={cn("flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold", mobilePane === "timeline" ? "bg-zinc-900 text-white" : "text-zinc-600")}><List className="h-3.5 w-3.5" />Plan</button>
              <button type="button" onClick={() => setMobilePane("map")} className={cn("flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold", mobilePane === "map" ? "bg-zinc-900 text-white" : "text-zinc-600")}><MapIcon className="h-3.5 w-3.5" />Map</button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex min-h-0 w-full flex-1 overflow-hidden print:block print:overflow-visible">
        <aside className={cn("glass-pane print-full flex min-h-0 w-full flex-col overflow-hidden border-r border-white/65 lg:w-[440px] lg:shrink-0 xl:w-[490px]", mobilePane === "map" && "hidden lg:flex")}>
          {view === "timeline" && (
            <>
              <div className="no-print flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/60 bg-white/25 px-4 py-2.5">
                {trip.days.map((day) => (
                  <button key={day.id} type="button" onClick={() => { setActiveDayId(day.id); setActiveStopId(null); }} className={cn("flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold", activeDay?.id === day.id ? "border-zinc-900 bg-zinc-900 text-white" : "border-white/70 bg-white/55 text-zinc-700")}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: createDayColor(day.dayNumber) }} />Day {day.dayNumber}
                  </button>
                ))}
              </div>
              {activeDay && (
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden print:overflow-visible">
                  <div className="shrink-0 px-4 pb-3 pt-4 sm:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2"><span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white" style={{ backgroundColor: dayColor }}>Day {activeDay.dayNumber}</span><span className="font-mono text-xs text-zinc-500">{formatShortDate(activeDay.date)}</span></div>
                        <h2 className="mt-1 text-base font-bold text-zinc-900">{activeDay.theme || activeDay.neighborhood}</h2>
                      </div>
                      <div className="no-print flex items-center gap-1.5">
                        {activeDayRouteUrl && <a href={activeDayRouteUrl} target="_blank" rel="noreferrer" className="glass-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700">Route<ExternalLink className="h-3 w-3" /></a>}
                        <button type="button" onClick={handleRegenerateDay} disabled={regenDayBusy} className="glass-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 disabled:opacity-60">{regenDayBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}Regen Day</button>
                      </div>
                    </div>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-5 print:overflow-visible">
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                      <SortableContext items={activeDaySites.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                        <div className="space-y-1">
                          {activeDaySites.map((item, idx) => (
                            <SortableStopCard key={item.id} item={item} city={trip.destinationName} index={idx} dayColor={dayColor} active={activeStopId === item.id} onFocus={() => setActiveStopId(item.id)} onToggleLock={() => handleUpdateItem(item.id, { isLocked: !item.isLocked })} onOpenSwap={() => setSwapState({ mode: "swap", item })} onDelete={() => handleDeleteItem(item.id)} onUpdateField={(patch) => handleUpdateItem(item.id, patch)} />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                    <button type="button" onClick={() => setSwapState({ mode: "add" })} className="glass-card no-print mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border-dashed py-2.5 text-xs font-semibold text-zinc-700 hover:text-teal-800"><Plus className="h-3.5 w-3.5" />Add stop to Day {activeDay.dayNumber}</button>
                  </div>
                </div>
              )}
            </>
          )}

          {view === "food" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="shrink-0 border-b border-white/60 px-4 py-3.5 sm:px-5 flex items-center justify-between">
                <div><h2 className="text-base font-bold text-zinc-900">Food & Drinks</h2><p className="text-xs text-zinc-500">{totalFoodCount} dining, cafe & nightlife spots</p></div>
                <div className="glass-pill rounded-xl px-2.5 py-1 text-right"><div className="text-[10px] font-semibold uppercase text-zinc-500">Est. Food</div><div className="font-mono text-xs font-bold">~${Math.round(totalFoodSpend)}</div></div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5">
                {foodByDay.map(({ day, items }) => (
                  <div key={day.id}>
                    <div className="mb-2 flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: createDayColor(day.dayNumber) }} /><h3 className="text-xs font-bold uppercase tracking-wide text-zinc-700">Day {day.dayNumber} · {formatShortDate(day.date)}</h3></div>
                    <div className="space-y-2">
                      {items.map((item) => (
                        <div key={item.id} onClick={() => setActiveStopId(item.id)} className={cn("cursor-pointer rounded-2xl p-3.5", activeStopId === item.id ? "glass-card-active" : "glass-card")}>
                          <div className="flex items-start gap-3">
                            <PlacePhoto name={item.displayName} city={trip.destinationName} category={item.category} className="h-24 w-28" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5"><span className="font-mono text-[11px] font-semibold text-zinc-600">{formatTime12h(item.startTime)}</span><span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", (SLOT_BADGES[item.slotType] ?? SLOT_BADGES.cafe).className)}>{(SLOT_BADGES[item.slotType] ?? SLOT_BADGES.cafe).label}</span></div>
                                  <h4 className="mt-1 truncate text-sm font-semibold text-zinc-900">{item.displayName}</h4>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                                    {item.neighborhood && <span>{item.neighborhood}</span>}
                                    {item.rating != null && <span className="inline-flex items-center gap-0.5 font-medium text-zinc-700"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{item.rating.toFixed(1)}</span>}
                                    {item.priceLevel != null && <span>{formatPriceLevel(item.priceLevel)}</span>}
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                                  <button type="button" onClick={() => setSwapState({ mode: "swap", item })} className="rounded-lg p-1.5 text-zinc-400 hover:bg-teal-50 hover:text-teal-700"><ArrowLeftRight className="h-3.5 w-3.5" /></button>
                                  {item.mapsUrl && <a href={item.mapsUrl} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-zinc-400 hover:text-zinc-800"><ExternalLink className="h-3.5 w-3.5" /></a>}
                                </div>
                              </div>
                              {item.rationale && <p className="mt-1.5 line-clamp-2 text-xs text-zinc-600">{item.rationale}</p>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {view === "stay" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="shrink-0 border-b border-white/60 px-4 py-3.5 sm:px-5"><h2 className="text-base font-bold text-zinc-900">Stay & Best Base Areas</h2><p className="text-xs text-zinc-500">Save your hotel or choose a neighborhood closest to your stops</p></div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
                <div className="glass-card rounded-2xl p-4">
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500"><BedDouble className="h-3.5 w-3.5 text-teal-700" />Your stay / base area</label>
                  <div className="flex gap-2">
                    <input value={lodgingDraft} onChange={(e) => setLodgingDraft(e.target.value)} placeholder="Hotel name or neighborhood..." className="glass-input flex-1 rounded-xl px-3 py-2 text-xs font-medium outline-none" />
                    <button type="button" disabled={savingLodging} onClick={() => handleSaveLodging(lodgingDraft)} className="glass-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold text-white">{savedLodgingToast ? "Saved!" : "Save"}</button>
                  </div>
                </div>
                <div className="space-y-2">
                  {neighborhoodStats.map((area, idx) => {
                    const isChosen = (trip.constraints?.lodgingArea || "").toLowerCase() === area.name.toLowerCase();
                    return (
                      <div key={area.name} className={cn("rounded-2xl p-3.5", isChosen ? "glass-card-active" : "glass-card")}>
                        <div className="flex items-start gap-3">
                          <PlacePhoto name={area.name} city={trip.destinationName} category="stay" className="h-22 w-28" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div><div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-teal-700" /><span className="text-sm font-semibold text-zinc-900">{area.name}</span>{idx === 0 && <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-semibold text-white">Best hub</span>}</div><p className="mt-1 text-xs text-zinc-500">{area.count} curated stops · Days {Array.from(area.days).sort().join(", ")}</p></div>
                              <button type="button" onClick={() => handleSaveLodging(area.name)} className={cn("rounded-lg px-2.5 py-1 text-[11px] font-semibold", isChosen ? "bg-teal-700 text-white" : "bg-white/75 text-zinc-700")}>{isChosen ? "Selected" : "Set base"}</button>
                            </div>
                            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hotels in ${area.name}, ${trip.destinationName}`)}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline">Browse hotels on Maps<ExternalLink className="h-3 w-3" /></a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === "travel" && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <div className="shrink-0 border-b border-white/60 px-4 py-3.5 sm:px-5">
                <h2 className="text-base font-bold text-zinc-900">Travel & Transit</h2>
                <p className="text-xs text-zinc-500">{totalTransitStats.legs} legs · ~{totalTransitStats.minutes} min · {formatDistance(totalTransitStats.meters)} total</p>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {[{ id: "walk", label: "Walk", icon: Footprints }, { id: "transit", label: "Transit", icon: Bus }, { id: "drive", label: "Drive", icon: Car }].map((m) => {
                    const Icon = m.icon;
                    const active = (trip.constraints?.travelMode ?? "walk") === m.id;
                    return <button key={m.id} type="button" onClick={() => handleUpdateTravelMode(m.id)} className={cn("flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold", active ? "bg-teal-700 text-white" : "bg-white/65 text-zinc-700")}><Icon className="h-3.5 w-3.5" />{m.label}</button>;
                  })}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
                {trip.days.map((day) => {
                  const routeUrl = buildGoogleMapsDayRouteUrl(day.items.map((i) => ({ name: i.displayName, lat: i.lat, lng: i.lng })));
                  return (
                    <div key={day.id} className="glass-card rounded-2xl p-3.5">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-200/60">
                        <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: createDayColor(day.dayNumber) }} /><div className="text-xs font-bold text-zinc-900">Day {day.dayNumber} · {day.neighborhood || day.theme}</div></div>
                        {routeUrl && <a href={routeUrl} target="_blank" rel="noreferrer" className="glass-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white">Maps route<ExternalLink className="h-3 w-3" /></a>}
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        {day.items.slice(0, -1).map((from, idx) => {
                          const to = day.items[idx + 1];
                          return (
                            <div key={from.id} onClick={() => setActiveStopId(to.id)} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl bg-white/50 px-2.5 py-2 text-[11px] hover:bg-white/85">
                              <div className="min-w-0 truncate text-zinc-700"><span className="font-medium">{from.displayName}</span><span className="mx-1.5 text-zinc-400">→</span><span className="font-medium">{to.displayName}</span></div>
                              <span className={cn("shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold", (from.travelToNextMin ?? 0) >= 30 ? "bg-amber-100 text-amber-800" : "bg-zinc-200/70 text-zinc-700")}>{from.travelToNextMin ?? 0}m · {formatDistance(from.travelToNextMeters)}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        <section className={cn("map-pane relative h-full min-h-0 min-w-0 flex-1 overflow-hidden", mobilePane === "timeline" && "hidden lg:block")}>
          {view === "timeline" ? (
            <div className="glass-pill absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full p-1">
              <button type="button" onClick={() => setShowAllDaysOnMap(false)} className={cn("rounded-full px-3 py-1 text-[11px] font-semibold", !showAllDaysOnMap ? "bg-zinc-900 text-white" : "text-zinc-700")}>Day {activeDay?.dayNumber ?? 1}</button>
              <button type="button" onClick={() => setShowAllDaysOnMap(true)} className={cn("rounded-full px-3 py-1 text-[11px] font-semibold", showAllDaysOnMap ? "bg-zinc-900 text-white" : "text-zinc-700")}>All Days</button>
            </div>
          ) : (
            <div className="glass-pill absolute left-3 top-3 z-10 rounded-full px-3 py-1.5 text-[11px] font-semibold capitalize text-zinc-800">Showing: {view === "food" ? "Food & Drinks" : view === "stay" ? "All Stops (Stay Hubs)" : "All Trip Routes"}</div>
          )}
          <ItineraryMap center={{ lat: trip.destLat, lng: trip.destLng }} city={trip.destinationName} stops={mapStops} activeStopId={activeStopId} onSelectStop={(id) => { setActiveStopId(id); const owner = trip.days.find((d) => d.items.some((i) => i.id === id)); if (owner && owner.id !== activeDayId) setActiveDayId(owner.id); }} showAllDays={view !== "timeline" || showAllDaysOnMap} />
        </section>
      </div>

      {swapState && activeDay && <SwapDrawer mode={swapState.mode} tripId={trip.id} city={trip.destinationName} destLat={trip.destLat} destLng={trip.destLng} targetItem={swapState.item} onClose={() => setSwapState(null)} onSelectSwap={handleSwapConfirm} onAddPlace={handleAddStop} />}
      {modalTab && <ShareExportModal trip={trip} initialTab={modalTab} onClose={() => setModalTab(null)} onTripUpdated={setTrip} />}
    </div>
  );
}
