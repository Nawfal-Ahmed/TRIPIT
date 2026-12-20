import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Clock, ExternalLink, Footprints, Plus, Printer, Star } from "lucide-react";
import { Navbar } from "../components/Navbar.jsx";
import { ItineraryMap, mapStopsFromItems } from "../components/ItineraryMap.jsx";
import { PlacePhoto } from "../components/PlacePhoto.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import {
  buildGoogleMapsDayRouteUrl,
  cn,
  createDayColor,
  formatDateRange,
  formatDistance,
  formatPriceLevel,
  formatShortDate,
  formatTime12h,
} from "../lib/utils.js";

const FOOD_SLOTS = new Set(["breakfast", "lunch", "dinner", "cafe", "nightlife"]);
const FOOD_CATEGORIES = ["restaurant", "cafe", "bakery", "food_market", "bar", "nightlife", "ramen", "bistro"];
const STAY_CATEGORIES = ["hotel", "stay", "lodging", "hostel", "resort", "airbnb", "check_in", "accommodation"];

function isVisitingSite(item) {
  const cat = String(item.category || "").toLowerCase();
  const title = String(item.displayName || "").toLowerCase();
  const isFood = FOOD_SLOTS.has(item.slotType) || FOOD_CATEGORIES.some((k) => cat.includes(k));
  const isStay = STAY_CATEGORIES.some((k) => cat.includes(k)) || title.includes("check in to hotel") || title.includes("check-in");
  return !isFood && !isStay;
}

export default function SharePage() {
  const { token } = useParams();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeDayId, setActiveDayId] = useState("");
  const [activeStopId, setActiveStopId] = useState(null);

  useEffect(() => {
    fetch(`/api/shared/${token}`)
      .then(async (r) => (r.ok ? (await r.json()).trip : null))
      .then((t) => {
        setTrip(t);
        if (t?.days?.[0]) setActiveDayId(t.days[0].id);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const activeDay = trip?.days?.find((d) => d.id === activeDayId) ?? trip?.days?.[0];
  const dayColor = activeDay ? createDayColor(activeDay.dayNumber) : "#0f766e";
  const activeDaySites = useMemo(() => (activeDay ? activeDay.items.filter(isVisitingSite) : []), [activeDay]);
  const mapStops = useMemo(() => (activeDay ? mapStopsFromItems(activeDay.dayNumber, activeDaySites) : []), [activeDay, activeDaySites]);
  const routeUrl = activeDay ? buildGoogleMapsDayRouteUrl(activeDaySites.map((i) => ({ name: i.displayName, lat: i.lat, lng: i.lng }))) : null;

  if (loading) return <div className="flex h-dvh items-center justify-center"><div className="glass-panel rounded-2xl px-6 py-4 text-xs font-semibold">Loading shared trip...</div></div>;
  if (!trip) return <NotFoundPage />;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-transparent print:h-auto print:overflow-visible">
      <Navbar
        fullWidth
        dataSourceBadge="Shared Itinerary · Read-only"
        rightSlot={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-white/80"><Printer className="h-3.5 w-3.5" />Print / PDF</button>
            <Link to="/" className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" />Plan your own</Link>
          </div>
        }
      />
      <div className="glass-pane border-b border-white/60">
        <div className="px-4 py-3 sm:px-6">
          <h1 className="text-xl font-bold text-zinc-900">{trip.title}</h1>
          <p className="mt-0.5 text-xs text-zinc-500">{trip.destinationName} · {formatDateRange(trip.startDate, trip.endDate)} · <span className="capitalize">{trip.budgetTier}</span> · <span className="capitalize">{trip.pace} pace</span></p>
        </div>
      </div>
      <div className="flex min-h-0 w-full flex-1 overflow-hidden print:block print:overflow-visible">
        <aside className="glass-pane print-full flex min-h-0 w-full flex-col overflow-hidden border-r border-white/65 lg:w-[440px] lg:shrink-0 xl:w-[490px]">
          <div className="no-print flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/60 bg-white/25 px-4 py-2.5">
            {trip.days.map((d) => (
              <button key={d.id} type="button" onClick={() => { setActiveDayId(d.id); setActiveStopId(null); }} className={cn("flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold", activeDay?.id === d.id ? "border-zinc-900 bg-zinc-900/90 text-white" : "glass-pill text-zinc-700")}>
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: createDayColor(d.dayNumber) }} />Day {d.dayNumber}
              </button>
            ))}
          </div>
          {activeDay && (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden print:overflow-visible">
              <div className="shrink-0 px-4 pb-3 pt-4 sm:px-5">
                <div className="flex items-start justify-between gap-2">
                  <div><span className="font-mono text-xs text-zinc-500">{formatShortDate(activeDay.date)}</span><h2 className="text-base font-bold text-zinc-900">{activeDay.theme || activeDay.neighborhood}</h2></div>
                  {routeUrl && <a href={routeUrl} target="_blank" rel="noreferrer" className="no-print glass-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700">Open route<ExternalLink className="h-3 w-3" /></a>}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-5 print:overflow-visible space-y-1.5">
                {activeDaySites.map((item, idx) => (
                  <div key={item.id}>
                    <div onClick={() => setActiveStopId(item.id)} className={cn("print-card cursor-pointer rounded-2xl p-3.5", activeStopId === item.id ? "glass-card-active" : "glass-card")}>
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ backgroundColor: dayColor }}>{idx + 1}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-zinc-600">{formatTime12h(item.startTime)}</span>
                            {item.mapsUrl && <a href={item.mapsUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="no-print text-zinc-400 hover:text-teal-700"><ExternalLink className="h-3.5 w-3.5" /></a>}
                          </div>
                          <div className="mt-1 flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm font-semibold text-zinc-900">{item.displayName}</h3>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                                {item.neighborhood && <span>{item.neighborhood}</span>}
                                {item.rating != null && <span className="inline-flex items-center gap-0.5 font-medium text-zinc-700"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{item.rating.toFixed(1)}</span>}
                                {item.priceLevel != null && <span>{formatPriceLevel(item.priceLevel)}</span>}
                                <span className="inline-flex items-center gap-0.5"><Clock className="h-3 w-3" />{item.durationMin}m</span>
                              </div>
                            </div>
                            <PlacePhoto name={item.displayName} city={trip.destinationName} category={item.category} className="h-20 w-24" />
                          </div>
                          {item.rationale && <p className="mt-1.5 text-xs text-zinc-600">{item.rationale}</p>}
                        </div>
                      </div>
                    </div>
                    {item.travelToNextMin != null && (
                      <div className="my-1 ml-5 flex items-center gap-2 border-l-2 border-dashed border-zinc-300/80 pl-4 py-0.5 text-[11px] text-zinc-500">
                        <Footprints className="h-3 w-3 text-zinc-400" />{item.travelToNextMin} min · {formatDistance(item.travelToNextMeters)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
        <section className="map-pane relative hidden h-full min-h-0 min-w-0 flex-1 overflow-hidden lg:block">
          <ItineraryMap center={{ lat: trip.destLat, lng: trip.destLng }} city={trip.destinationName} stops={mapStops} activeStopId={activeStopId} onSelectStop={setActiveStopId} />
        </section>
      </div>
    </div>
  );
}
