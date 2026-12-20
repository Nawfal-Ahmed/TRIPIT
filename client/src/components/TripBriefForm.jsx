import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Accessibility, ArrowLeft, ArrowRight, Baby, Building2, Bus, Calendar, Car,
  Check, Compass, Footprints, Gem, Globe2, Landmark, Loader2, MapPin, Moon,
  Pencil, Plus, ShoppingBag, Sparkles, Trees, User, Users, Utensils, Wallet, X,
} from "lucide-react";
import { BUDGET_LABELS, BUDGET_TIERS, cn, formatDateRange, INTEREST_LABELS, INTERESTS, PACE_LABELS, PACES } from "../lib/utils.js";

const COUNTRY_CATALOG = [
  { name: "Japan", tagline: "Temples, ramen alleys, neon & mountain towns", accent: "from-rose-500/15 to-amber-500/10", lat: 35.6762, lng: 139.6503, defaultDestination: "Tokyo, Japan", suggestedStates: [{ name: "Tokyo", hint: "City & food", lat: 35.6762, lng: 139.6503, mappedCity: "Tokyo, Japan" }, { name: "Kyoto", hint: "Temples & gardens", lat: 35.0116, lng: 135.7681, mappedCity: "Kyoto, Japan" }, { name: "Osaka", hint: "Street food & nightlife" }, { name: "Hokkaido", hint: "Nature & ramen" }, { name: "Okinawa", hint: "Beaches & islands" }, { name: "Hiroshima", hint: "History & Miyajima" }, { name: "Nara", hint: "Shrines & deer park" }, { name: "Nagano", hint: "Alps & onsen" }, { name: "Fukuoka", hint: "Yatai stalls & coast" }] },
  { name: "Portugal", tagline: "Tiled hills, Atlantic cliffs & golden towns", accent: "from-teal-500/15 to-sky-500/10", lat: 38.7223, lng: -9.1393, defaultDestination: "Lisbon, Portugal", suggestedStates: [{ name: "Lisbon", hint: "Alfama & Belém", lat: 38.7223, lng: -9.1393, mappedCity: "Lisbon, Portugal" }, { name: "Porto & North", hint: "Wine & riverfront" }, { name: "Algarve", hint: "Sea caves & beaches" }, { name: "Sintra & Cascais", hint: "Palaces & coast" }, { name: "Alentejo", hint: "Vineyards & plains" }, { name: "Madeira", hint: "Volcanic trails" }, { name: "Azores", hint: "Crater lakes" }, { name: "Coimbra", hint: "Historic university" }] },
  { name: "France", tagline: "Art capitals, wine regions & coastal villages", accent: "from-indigo-500/15 to-rose-500/10", lat: 48.8566, lng: 2.3522, defaultDestination: "Paris, France", suggestedStates: [{ name: "Île-de-France (Paris)", hint: "Museums & bistros", lat: 48.8566, lng: 2.3522, mappedCity: "Paris, France" }, { name: "Provence-Alpes-Côte d'Azur", hint: "Nice & lavender" }, { name: "Normandy", hint: "Coast & Mont-Saint-Michel" }, { name: "Loire Valley", hint: "Châteaux & wine" }, { name: "Auvergne-Rhône-Alpes", hint: "Lyon & French Alps" }, { name: "Nouvelle-Aquitaine", hint: "Bordeaux & coast" }, { name: "Alsace (Grand Est)", hint: "Storybook towns" }, { name: "Brittany", hint: "Rugged coastline" }] },
  { name: "India", tagline: "Heritage cities, coffee hills, beaches & food", accent: "from-amber-500/15 to-emerald-500/10", lat: 12.9716, lng: 77.5946, defaultDestination: "Bengaluru, India", suggestedStates: [{ name: "Karnataka", hint: "Bengaluru, Coorg & Hampi", lat: 12.9716, lng: 77.5946, mappedCity: "Bengaluru, India" }, { name: "Kerala", hint: "Backwaters & hills" }, { name: "Rajasthan", hint: "Forts & deserts" }, { name: "Goa", hint: "Beaches & cafes" }, { name: "Maharashtra", hint: "Mumbai & Western Ghats" }, { name: "Tamil Nadu", hint: "Temples & coast" }, { name: "Himachal Pradesh", hint: "Mountains & trails" }, { name: "Uttarakhand", hint: "Rishikesh & peaks" }, { name: "Delhi", hint: "Markets & monuments" }, { name: "West Bengal", hint: "Kolkata & Darjeeling" }] },
  { name: "United States", tagline: "Iconic skylines, road trips & national parks", accent: "from-slate-500/15 to-orange-500/10", lat: 40.7128, lng: -74.006, defaultDestination: "New York, USA", suggestedStates: [{ name: "New York", hint: "NYC & Hudson Valley", lat: 40.7128, lng: -74.006, mappedCity: "New York, USA" }, { name: "California", hint: "SF, LA & Big Sur" }, { name: "Florida", hint: "Miami & Keys" }, { name: "Hawaii", hint: "Volcanoes & surf" }, { name: "Colorado", hint: "Rockies & Denver" }, { name: "Utah", hint: "National parks" }, { name: "Massachusetts", hint: "Boston & Cape Cod" }, { name: "Washington", hint: "Seattle & Pacific NW" }, { name: "Texas", hint: "Austin & BBQ" }, { name: "Arizona", hint: "Grand Canyon & Sedona" }] },
  { name: "Italy", tagline: "Ancient ruins, piazzas, lakes & coastal cliffs", accent: "from-emerald-500/15 to-rose-500/10", lat: 41.9028, lng: 12.4964, defaultDestination: "Rome, Italy", suggestedStates: [{ name: "Lazio (Rome)", hint: "Ancient history" }, { name: "Tuscany", hint: "Florence & vineyards" }, { name: "Veneto", hint: "Venice & Verona" }, { name: "Lombardy", hint: "Milan & Lake Como" }, { name: "Campania", hint: "Naples & Amalfi Coast" }, { name: "Sicily", hint: "Island food & ruins" }, { name: "Liguria", hint: "Cinque Terre" }, { name: "Emilia-Romagna", hint: "Bologna food capital" }] },
  { name: "Spain", tagline: "Tapas alleys, Gaudí icons & sunny coasts", accent: "from-amber-500/15 to-rose-500/10", lat: 41.3874, lng: 2.1686, defaultDestination: "Barcelona, Spain", suggestedStates: [{ name: "Catalonia (Barcelona)", hint: "Architecture & sea" }, { name: "Madrid", hint: "Museums & nightlife" }, { name: "Andalusia", hint: "Seville & Granada" }, { name: "Basque Country", hint: "San Sebastián pintxos" }, { name: "Valencia", hint: "Paella & beaches" }, { name: "Balearic Islands", hint: "Mallorca & Menorca" }] },
  { name: "Thailand", tagline: "Street markets, islands & northern temples", accent: "from-cyan-500/15 to-amber-500/10", lat: 13.7563, lng: 100.5018, defaultDestination: "Bangkok, Thailand", suggestedStates: [{ name: "Bangkok", hint: "Street food & temples" }, { name: "Chiang Mai", hint: "Mountains & markets" }, { name: "Phuket", hint: "Island beaches" }, { name: "Krabi", hint: "Limestone cliffs" }, { name: "Surat Thani", hint: "Koh Samui & Tao" }, { name: "Ayutthaya", hint: "Ancient ruins" }] },
  { name: "United Kingdom", tagline: "Historic cities, highlands & countryside pubs", accent: "from-sky-500/15 to-indigo-500/10", lat: 51.5072, lng: -0.1276, defaultDestination: "London, UK", suggestedStates: [{ name: "London", hint: "Museums & markets" }, { name: "Scotland", hint: "Edinburgh & Highlands" }, { name: "England (South West)", hint: "Cornwall & Bath" }, { name: "England (North)", hint: "York & Lake District" }, { name: "Wales", hint: "Castles & Snowdonia" }, { name: "Northern Ireland", hint: "Giant's Causeway" }] },
];

const INTEREST_ICONS = { food: Utensils, museums: Landmark, architecture: Building2, nightlife: Moon, nature: Trees, shopping: ShoppingBag, hidden_gems: Gem, family: Baby };
const BUDGET_ICONS = { budget: "$", moderate: "$$", upscale: "$$$", luxury: "$$$$" };
const PACE_EMOJI = { relaxed: "Easy mornings & lingering lunches", balanced: "Highlights with breathing room", packed: "Full days, see as much as possible" };
const PARTY_OPTIONS = [
  { id: "solo", label: "Solo", desc: "Flexible, go at your own rhythm", size: 1, kids: false, icon: User },
  { id: "couple", label: "Couple", desc: "Two travelers, balanced pace", size: 2, kids: false, icon: Users },
  { id: "friends", label: "Friends", desc: "Small group of 3–6 explorers", size: 4, kids: false, icon: Users },
  { id: "family", label: "Family", desc: "Prioritize kid-friendly stops", size: 4, kids: true, icon: Baby },
];
const TRAVEL_MODES = [
  { id: "walk", label: "Walking first", desc: "Auto-transit for longer hops", icon: Footprints },
  { id: "transit", label: "Public transit", desc: "Subway, tram, and bus", icon: Bus },
  { id: "drive", label: "Car / Taxi", desc: "Fast point-to-point rides", icon: Car },
];
const DIETARY_OPTIONS = [
  { id: "none", label: "No preference" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "vegan", label: "Vegan" },
  { id: "halal", label: "Halal" },
  { id: "gluten_free", label: "Gluten-free" },
];
const STEPS = [
  { id: "country", label: "Country" },
  { id: "states", label: "States" },
  { id: "dates", label: "Dates" },
  { id: "party", label: "Travelers" },
  { id: "budget", label: "Budget" },
  { id: "pace", label: "Pace" },
  { id: "interests", label: "Interests" },
  { id: "preferences", label: "Preferences" },
  { id: "review", label: "Review" },
];

function addDays(baseIso, days) {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function defaultDates() {
  const start = new Date();
  start.setDate(start.getDate() + 14);
  const startDate = start.toISOString().slice(0, 10);
  return { startDate, endDate: addDays(startDate, 3) };
}

export function TripBriefForm({ statusInfo }) {
  const navigate = useNavigate();
  const defaults = defaultDates();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState("forward");
  const totalSteps = STEPS.length;

  const [countryQuery, setCountryQuery] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedStates, setSelectedStates] = useState([]);
  const [customStateInput, setCustomStateInput] = useState("");
  const [regionSuggestions, setRegionSuggestions] = useState([]);
  const [showRegionDropdown, setShowRegionDropdown] = useState(false);
  const [resolvingState, setResolvingState] = useState(false);
  const [correctionNotice, setCorrectionNotice] = useState(null);

  const [startDate, setStartDate] = useState(defaults.startDate);
  const [endDate, setEndDate] = useState(defaults.endDate);
  const [partyPreset, setPartyPreset] = useState("couple");
  const [groupSize, setGroupSize] = useState(2);
  const [withKids, setWithKids] = useState(false);
  const [budgetTier, setBudgetTier] = useState("moderate");
  const [pace, setPace] = useState("balanced");
  const [interests, setInterests] = useState(["food", "architecture", "museums"]);
  const [travelMode, setTravelMode] = useState("walk");
  const [mobilityFriendly, setMobilityFriendly] = useState(false);
  const [dietary, setDietary] = useState("none");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const matchedCountryPreset = COUNTRY_CATALOG.find((c) => c.name.toLowerCase() === selectedCountry.trim().toLowerCase());
  const filteredCountries = COUNTRY_CATALOG.filter((c) => {
    const q = countryQuery.trim().toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || c.tagline.toLowerCase().includes(q);
  });

  useEffect(() => {
    if (step !== 1) return;
    const country = (selectedCountry || countryQuery).trim();
    const q = customStateInput.trim();
    if (!country || q.length < 1) { setRegionSuggestions([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/regions/search?country=${encodeURIComponent(country)}&q=${encodeURIComponent(q)}`);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) setRegionSuggestions(data.suggestions ?? []);
      } catch { /* silent */ }
    }, 180);
    return () => { cancelled = true; clearTimeout(t); };
  }, [step, selectedCountry, countryQuery, customStateInput]);

  function dayCount() {
    const s = new Date(`${startDate}T00:00:00Z`).getTime();
    const e = new Date(`${endDate}T00:00:00Z`).getTime();
    return Math.max(0, Math.floor((e - s) / 86_400_000) + 1);
  }

  function goToStep(next) {
    setError(null);
    const clamped = Math.max(0, Math.min(totalSteps - 1, next));
    setDirection(clamped >= step ? "forward" : "back");
    setStep(clamped);
  }

  function chooseCountry(name) {
    if (name.toLowerCase() !== selectedCountry.toLowerCase()) {
      setSelectedStates([]);
      setCustomStateInput("");
      setRegionSuggestions([]);
      setCorrectionNotice(null);
    }
    setSelectedCountry(name);
    setCountryQuery(name);
    setError(null);
  }

  function addVerifiedStateName(canonicalName) {
    setSelectedStates((prev) => (prev.some((s) => s.toLowerCase() === canonicalName.toLowerCase()) ? prev : [...prev, canonicalName]));
  }

  function toggleState(stateName) {
    setSelectedStates((prev) => prev.some((s) => s.toLowerCase() === stateName.toLowerCase()) ? prev.filter((s) => s.toLowerCase() !== stateName.toLowerCase()) : [...prev, stateName]);
    setError(null);
    setCorrectionNotice(null);
  }

  async function addCustomState(raw) {
    const cleaned = (raw ?? customStateInput).trim();
    const country = (selectedCountry || countryQuery).trim();
    if (!cleaned || !country) return false;
    const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);
    setResolvingState(true);
    setError(null);
    setCorrectionNotice(null);
    const corrections = [];
    const failures = [];
    try {
      for (const part of parts) {
        const res = await fetch(`/api/regions/search?country=${encodeURIComponent(country)}&q=${encodeURIComponent(part)}&resolve=1`);
        if (!res.ok) { failures.push(`Could not verify "${part}".`); continue; }
        const data = await res.json();
        if (data.status === "exact" && data.match) addVerifiedStateName(data.match.name);
        else if (data.status === "corrected" && data.match) {
          addVerifiedStateName(data.match.name);
          corrections.push(`"${part}" → "${data.match.name}"`);
        } else failures.push(data.message || `Could not find "${part}" inside ${country}.`);
      }
      if (corrections.length > 0) setCorrectionNotice(`Corrected spelling to match ${country}: ${corrections.join(", ")}`);
      if (failures.length > 0) { setError(failures[0]); return false; }
      setCustomStateInput("");
      setRegionSuggestions([]);
      setShowRegionDropdown(false);
      return true;
    } catch {
      setError("Network error while verifying place.");
      return false;
    } finally {
      setResolvingState(false);
    }
  }

  function canProceedFrom(curr) {
    if (curr === 0 && !(selectedCountry.trim() || countryQuery.trim())) return { ok: false, reason: "Select or type a country to continue." };
    if (curr === 1 && selectedStates.length === 0 && !customStateInput.trim()) return { ok: false, reason: "Pick or type at least one state or region you'd like to visit." };
    if (curr === 2 && (dayCount() < 1 || dayCount() > 14)) return { ok: false, reason: "Choose dates spanning 1 to 14 days." };
    if (curr === 6 && interests.length === 0) return { ok: false, reason: "Select at least one interest." };
    return { ok: true };
  }

  async function handleNext() {
    if (step === 0 && !selectedCountry.trim() && countryQuery.trim()) chooseCountry(countryQuery.trim());
    if (step === 1 && customStateInput.trim()) {
      const ok = await addCustomState(customStateInput);
      if (!ok) return;
      if (step < totalSteps - 1) goToStep(step + 1);
      return;
    }
    const check = canProceedFrom(step);
    if (!check.ok) { setError(check.reason); return; }
    if (step < totalSteps - 1) goToStep(step + 1);
  }

  async function resolveDestinationPayload() {
    const country = selectedCountry.trim() || countryQuery.trim() || "Japan";
    const firstState = selectedStates[0];
    const destLabel =
      selectedStates.length === 1
        ? `${selectedStates[0]}, ${country}`
        : selectedStates.length === 2
        ? `${selectedStates[0]} & ${selectedStates[1]}, ${country}`
        : selectedStates.length > 2
        ? `${selectedStates[0]} to ${selectedStates[selectedStates.length - 1]}, ${country}`
        : country;

    // Prefer exact real coordinates from /api/regions/search (catalog + OpenStreetMap)
    if (firstState) {
      try {
        const res = await fetch(
          `/api/regions/search?country=${encodeURIComponent(country)}&q=${encodeURIComponent(firstState)}&resolve=1`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.match?.lat != null && data.match?.lng != null && Number.isFinite(data.match.lat)) {
            return {
              destinationName: destLabel,
              destLat: data.match.lat,
              destLng: data.match.lng,
            };
          }
        }
      } catch {
        // fall through to preset coordinates
      }
    }

    if (matchedCountryPreset) {
      for (const stateName of selectedStates) {
        const m = matchedCountryPreset.suggestedStates.find((st) => st.name.toLowerCase() === stateName.toLowerCase());
        if (m?.mappedCity && m.lat != null && m.lng != null) return { destinationName: destLabel, destLat: m.lat, destLng: m.lng };
      }
      return { destinationName: destLabel, destLat: matchedCountryPreset.lat, destLng: matchedCountryPreset.lng };
    }
    return { destinationName: destLabel, destLat: 35.6762, destLng: 139.6503 };
  }

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);
    try {
      const dest = await resolveDestinationPayload();
      const res = await fetch("/api/trips", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinationName: dest.destinationName,
          destLat: dest.destLat,
          destLng: dest.destLng,
          startDate,
          endDate,
          budgetTier,
          pace,
          interests,
          constraints: { withKids, mobilityFriendly, dietary, travelMode, lodgingArea: "", preferredStates: selectedStates, groupSize },
        }),
      });
      const rawText = await res.text();
      let data = {};
      try { data = rawText ? JSON.parse(rawText) : {}; } catch { /* non-JSON proxy error */ }
      if (!res.ok) {
        setError(data.error || `Server error (${res.status}) while creating your trip.`);
        setSubmitting(false);
        return;
      }
      if (!data.trip?.id) {
        setError("Unexpected response from server while creating your trip.");
        setSubmitting(false);
        return;
      }
      window.dispatchEvent(new Event("tripit-auth-change"));
      navigate(`/trips/${data.trip.id}?generate=1`);
    } catch (err) {
      setError(err?.message ? `Network error: ${err.message}` : "Network error while creating your trip.");
      setSubmitting(false);
    }
  }

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (e.key === "Enter" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag) && step < totalSteps - 1) {
        e.preventDefault();
        void handleNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const dc = dayCount();
  const progressPct = Math.round(((step + 1) / totalSteps) * 100);
  const suggestedStates = matchedCountryPreset?.suggestedStates ?? [];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-4xl flex-col justify-center px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold text-teal-900">
          <Sparkles className="h-3 w-3 text-teal-700" />Real places. Curated day by day.
        </div>
        <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-zinc-700">
          <span className={cn("h-1.5 w-1.5 rounded-full", statusInfo.isDemoMode ? "bg-amber-500" : "bg-emerald-500")} />
          {statusInfo.isDemoMode ? "Demo catalog · MongoDB connected" : `Live: ${statusInfo.placesProvider} + ${statusInfo.curatorProvider}`}
        </span>
      </div>

      <div className="glass-panel relative overflow-hidden rounded-3xl">
        <div className="h-1.5 w-full overflow-hidden bg-white/40">
          <div className="h-full origin-left bg-teal-700/90 transition-transform duration-200 ease-out" style={{ transform: `scaleX(${progressPct / 100})` }} />
        </div>
        <div className="flex items-center justify-between gap-3 border-b border-white/60 bg-white/25 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
            <Compass className="h-4 w-4 text-teal-700" />
            <span className="font-mono text-zinc-900">{String(step + 1).padStart(2, "0")}</span>
            <span className="text-zinc-300">/</span>
            <span className="font-mono">{String(totalSteps).padStart(2, "0")}</span>
            <span className="ml-1 hidden text-zinc-400 sm:inline">·</span>
            <span className="hidden font-semibold text-zinc-700 sm:inline">{STEPS[step].label}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, idx) => {
              const reachable = idx <= step || (idx === 1 ? Boolean(selectedCountry || countryQuery.trim()) : Boolean(selectedCountry && selectedStates.length > 0));
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!reachable}
                  onClick={() => reachable && goToStep(idx)}
                  title={s.label}
                  className={cn("h-2 rounded-full transition-[width,background-color] duration-200", idx === step ? "w-6 bg-teal-700" : idx < step ? "w-2 bg-teal-500/60" : "w-2 bg-zinc-200", !reachable && "cursor-not-allowed opacity-50")}
                />
              );
            })}
          </div>
        </div>

        <div className="min-h-[430px] px-5 py-7 sm:min-h-[450px] sm:px-10 sm:py-9">
          <div key={step} className={direction === "forward" ? "carousel-slide-next" : "carousel-slide-prev"}>
            {step === 0 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Which country are you headed to?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Pick a country below or type any country name — next we&apos;ll ask which states or regions you want to visit.</p>
                <div className="relative mt-5">
                  <Globe2 className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-teal-700" />
                  <input type="text" value={countryQuery} onChange={(e) => { setCountryQuery(e.target.value); setSelectedCountry(""); setError(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void handleNext(); } }} placeholder="Type a country (Japan, India, Portugal, Italy...)" className="glass-input w-full rounded-2xl py-3.5 pl-11 pr-4 text-sm font-medium text-zinc-900 outline-none focus:ring-4 focus:ring-teal-600/15" />
                </div>
                <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredCountries.slice(0, 6).map((country) => {
                    const active = selectedCountry.toLowerCase() === country.name.toLowerCase();
                    return (
                      <button key={country.name} type="button" onClick={() => chooseCountry(country.name)} className={cn("group relative flex flex-col justify-between overflow-hidden rounded-2xl p-4 text-left", active ? "glass-card-active ring-2 ring-teal-700/15" : "glass-card")}>
                        <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br opacity-60 transition-opacity group-hover:opacity-100", country.accent)} />
                        <div className="relative flex items-start justify-between gap-2">
                          <div><div className="text-sm font-bold text-zinc-900">{country.name}</div><div className="text-[11px] font-medium text-zinc-500">{country.suggestedStates.length} suggested regions</div></div>
                          {active && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-700 text-white"><Check className="h-3 w-3" /></span>}
                        </div>
                        <p className="relative mt-3 text-xs text-zinc-600">{country.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Which states or regions in {selectedCountry || countryQuery} are you open to visiting?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Pick suggestions or type your own — we verify every place exists in {selectedCountry || countryQuery} and auto-correct typos.</p>
                <div className="relative mt-5">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-700" />
                      <input
                        type="text"
                        value={customStateInput}
                        onFocus={() => setShowRegionDropdown(true)}
                        onBlur={() => setTimeout(() => setShowRegionDropdown(false), 180)}
                        onChange={(e) => { setCustomStateInput(e.target.value); setShowRegionDropdown(true); setError(null); setCorrectionNotice(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (customStateInput.trim()) void addCustomState(); else void handleNext(); } }}
                        placeholder={`Type a state, city, or region in ${selectedCountry || countryQuery}...`}
                        className="glass-input w-full rounded-2xl py-3 pl-10 pr-4 text-sm font-medium text-zinc-900 outline-none focus:ring-4 focus:ring-teal-600/15"
                      />
                    </div>
                    <button type="button" onClick={() => void addCustomState()} disabled={!customStateInput.trim() || resolvingState} className="glass-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-semibold text-white disabled:opacity-40">
                      {resolvingState ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                      {resolvingState ? "Checking..." : "Add"}
                    </button>
                  </div>
                  {showRegionDropdown && customStateInput.trim().length >= 1 && regionSuggestions.length > 0 && (
                    <div className="glass-dropdown absolute z-20 mt-1.5 w-full overflow-hidden rounded-2xl">
                      {regionSuggestions.map((opt) => (
                        <button
                          key={`${opt.name}-${opt.subtitle}`}
                          type="button"
                          onMouseDown={() => {
                            addVerifiedStateName(opt.name);
                            const typed = customStateInput.trim();
                            setCustomStateInput("");
                            setRegionSuggestions([]);
                            setShowRegionDropdown(false);
                            setError(null);
                            if (opt.matchType === "fuzzy") setCorrectionNotice(`Corrected "${typed}" → "${opt.name}" (verified in ${selectedCountry || countryQuery})`);
                            else setCorrectionNotice(null);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-teal-50/75"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-zinc-900">{opt.name}</span>
                              {opt.matchType === "fuzzy" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Closest match</span>}
                            </div>
                            <div className="truncate text-[11px] text-zinc-500">{opt.subtitle}</div>
                          </div>
                          <span className="shrink-0 rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">{opt.verifiedBy === "openstreetmap" ? "Verified" : "Match"}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {correctionNotice && (
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/90 px-3 py-1.5 text-xs font-medium text-teal-900">
                    <Check className="h-3.5 w-3.5 shrink-0 text-teal-700" />{correctionNotice}
                  </div>
                )}

                {selectedStates.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Selected ({selectedStates.length}):</span>
                    {selectedStates.map((st) => (
                      <span key={st} className="inline-flex items-center gap-1 rounded-full bg-zinc-900/90 px-3 py-1 text-xs font-semibold text-white">
                        {st}<button type="button" onClick={() => setSelectedStates((p) => p.filter((x) => x !== st))} className="rounded-full p-0.5 text-zinc-300 hover:bg-white/15 hover:text-white"><X className="h-3 w-3" /></button>
                      </span>
                    ))}
                  </div>
                )}

                {suggestedStates.length > 0 && (
                  <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {suggestedStates.map((st) => {
                      const active = selectedStates.some((s) => s.toLowerCase() === st.name.toLowerCase());
                      return (
                        <button key={st.name} type="button" onClick={() => toggleState(st.name)} className={cn("flex items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-left", active ? "glass-card-active ring-1 ring-teal-700/20" : "glass-card")}>
                          <div className="min-w-0"><div className="truncate text-xs font-bold text-zinc-900">{st.name}</div>{st.hint && <div className="truncate text-[11px] text-zinc-500">{st.hint}</div>}</div>
                          <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", active ? "border-teal-700 bg-teal-700 text-white" : "border-zinc-300 bg-white/70")}>{active && <Check className="h-3 w-3" />}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">When are you visiting {selectedStates[0] || selectedCountry}?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Pick a trip length or exact start and end dates (1 to 14 days).</p>
                <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[{ days: 2, label: "Quick getaway", sub: "2 days" }, { days: 3, label: "Long weekend", sub: "3 days" }, { days: 5, label: "Classic trip", sub: "5 days" }, { days: 7, label: "Full week", sub: "7 days" }].map((preset) => (
                    <button key={preset.days} type="button" onClick={() => { setEndDate(addDays(startDate, preset.days - 1)); setError(null); }} className={cn("rounded-2xl p-3.5 text-left", dc === preset.days ? "glass-card-active ring-2 ring-teal-700/15" : "glass-card")}>
                      <div className="text-xs font-bold text-zinc-900">{preset.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] font-medium text-teal-700">{preset.sub}</div>
                    </button>
                  ))}
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="glass-card rounded-2xl p-4">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500"><Calendar className="h-3.5 w-3.5 text-teal-700" />Start date</label>
                    <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); if (e.target.value > endDate) setEndDate(e.target.value); setError(null); }} className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-medium outline-none" />
                  </div>
                  <div className="glass-card rounded-2xl p-4">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500"><Calendar className="h-3.5 w-3.5 text-teal-700" />End date</label>
                    <input type="date" value={endDate} min={startDate} onChange={(e) => { setEndDate(e.target.value); setError(null); }} className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-medium outline-none" />
                  </div>
                </div>
                {dc > 0 && <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800"><Check className="h-3.5 w-3.5" />{formatDateRange(startDate, endDate)} · {dc} {dc === 1 ? "day" : "days"}</div>}
              </div>
            )}

            {step === 3 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Who&apos;s traveling?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Helps us tune vibe, venue suitability, and evening plans.</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {PARTY_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = partyPreset === opt.id;
                    return (
                      <button key={opt.id} type="button" onClick={() => { setPartyPreset(opt.id); setGroupSize(opt.size); setWithKids(opt.kids); setError(null); }} className={cn("flex items-start gap-3.5 rounded-2xl p-5 text-left", active ? "glass-card-active ring-2 ring-teal-700/15" : "glass-card")}>
                        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", active ? "bg-teal-700 text-white" : "bg-zinc-100 text-zinc-700")}><Icon className="h-5 w-5" /></span>
                        <div className="flex-1"><div className="flex items-center justify-between"><span className="text-sm font-bold text-zinc-900">{opt.label}</span>{active && <Check className="h-4 w-4 text-teal-700" />}</div><p className="mt-0.5 text-xs text-zinc-500">{opt.desc}</p></div>
                      </button>
                    );
                  })}
                </div>
                <div className="glass-card mt-5 flex items-center justify-between rounded-2xl px-4 py-3">
                  <span className="text-xs font-semibold text-zinc-700">Exact group size</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setGroupSize((g) => Math.max(1, g - 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-sm font-bold">−</button>
                    <span className="w-8 text-center font-mono text-sm font-bold">{groupSize}</span>
                    <button type="button" onClick={() => setGroupSize((g) => Math.min(20, g + 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-sm font-bold">+</button>
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">What&apos;s your budget style?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">We score real restaurants and activities to match your spend tier.</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {BUDGET_TIERS.map((tier) => {
                    const active = budgetTier === tier;
                    return (
                      <button key={tier} type="button" onClick={() => { setBudgetTier(tier); setError(null); }} className={cn("flex items-center justify-between rounded-2xl p-5 text-left", active ? "glass-card-active ring-2 ring-teal-700/15" : "glass-card")}>
                        <div className="flex items-start gap-3.5">
                          <span className={cn("flex h-10 min-w-[52px] items-center justify-center rounded-xl px-2 font-mono text-xs font-bold", active ? "bg-teal-700 text-white" : "bg-zinc-100 text-zinc-700")}>{BUDGET_ICONS[tier]}</span>
                          <div><div className="text-sm font-bold text-zinc-900">{BUDGET_LABELS[tier].label}</div><p className="mt-0.5 text-xs text-zinc-500">{BUDGET_LABELS[tier].desc}</p></div>
                        </div>
                        {active && <Check className="h-4 w-4 shrink-0 text-teal-700" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 5 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">How packed should each day feel?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Controls how many stops and meal windows we schedule per day.</p>
                <div className="mt-6 grid gap-3">
                  {PACES.map((p) => {
                    const active = pace === p;
                    return (
                      <button key={p} type="button" onClick={() => { setPace(p); setError(null); }} className={cn("flex items-center justify-between rounded-2xl px-5 py-4.5 text-left", active ? "glass-card-active ring-2 ring-teal-700/15" : "glass-card")}>
                        <div><div className="flex items-center gap-2.5"><span className="text-sm font-bold text-zinc-900">{PACE_LABELS[p].label}</span><span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-600">{PACE_LABELS[p].desc}</span></div><p className="mt-1 text-xs text-zinc-500">{PACE_EMOJI[p]}</p></div>
                        <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", active ? "border-teal-700 bg-teal-700 text-white" : "border-zinc-300 bg-white")}>{active && <Check className="h-3.5 w-3.5" />}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 6 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">What excites you most?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Pick as many as you like — we&apos;ll balance them across your neighborhoods.</p>
                <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {INTERESTS.map((interest) => {
                    const Icon = INTEREST_ICONS[interest];
                    const active = interests.includes(interest);
                    return (
                      <button key={interest} type="button" onClick={() => { setInterests((prev) => prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]); setError(null); }} className={cn("flex flex-col items-start gap-3 rounded-2xl p-4 text-left transition-colors", active ? "border border-white/25 bg-zinc-900/90 text-white shadow-sm" : "glass-card text-zinc-800")}>
                        <div className="flex w-full items-center justify-between"><Icon className={cn("h-5 w-5", active ? "text-teal-300" : "text-teal-700")} />{active && <Check className="h-4 w-4 text-teal-300" />}</div>
                        <span className="text-xs font-semibold leading-snug">{INTEREST_LABELS[interest]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 7 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Any travel preferences?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">All optional — skip straight ahead if you have no special requirements.</p>
                <div className="mt-6 space-y-5">
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {TRAVEL_MODES.map((m) => {
                      const Icon = m.icon;
                      const active = travelMode === m.id;
                      return (
                        <button key={m.id} type="button" onClick={() => setTravelMode(m.id)} className={cn("flex flex-col gap-1.5 rounded-2xl p-4 text-left", active ? "glass-card-active ring-2 ring-teal-700/15" : "glass-card")}>
                          <Icon className={cn("h-4.5 w-4.5", active ? "text-teal-700" : "text-zinc-500")} />
                          <div className="text-xs font-bold text-zinc-900">{m.label}</div>
                          <div className="text-[11px] text-zinc-500">{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DIETARY_OPTIONS.map((d) => (
                      <button key={d.id} type="button" onClick={() => setDietary(d.id)} className={cn("rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors", dietary === d.id ? "border-teal-700 bg-teal-700 text-white" : "border-zinc-200 bg-white/80 text-zinc-600")}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setMobilityFriendly((v) => !v)} className={cn("flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left", mobilityFriendly ? "glass-card-active" : "glass-card")}>
                    <div className="flex items-center gap-3"><Accessibility className={cn("h-4.5 w-4.5", mobilityFriendly ? "text-teal-700" : "text-zinc-500")} /><div><div className="text-xs font-bold text-zinc-900">Step-free / mobility-friendly priority</div><div className="text-[11px] text-zinc-500">Penalizes venues flagged as harder to access</div></div></div>
                    <span className={cn("flex h-5 w-9 items-center rounded-full p-0.5 transition-colors", mobilityFriendly ? "bg-teal-700 justify-end" : "bg-zinc-200 justify-start")}><span className="h-4 w-4 rounded-full bg-white shadow-xs" /></span>
                  </button>
                </div>
              </div>
            )}

            {step === 8 && (
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">Ready to build your trip?</h1>
                <p className="mt-1.5 text-sm text-zinc-500">Review your answers or click any card to jump back and edit.</p>
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {[
                    { label: "Country", value: selectedCountry || countryQuery, targetStep: 0, icon: Globe2 },
                    { label: "Dates", value: `${formatDateRange(startDate, endDate)} (${dc}d)`, targetStep: 2, icon: Calendar },
                    { label: "Travelers", value: `${PARTY_OPTIONS.find((p) => p.id === partyPreset)?.label} · ${groupSize}${withKids ? " (with kids)" : ""}`, targetStep: 3, icon: Users },
                    { label: "Budget", value: BUDGET_LABELS[budgetTier].label, targetStep: 4, icon: Wallet },
                    { label: "Pace", value: `${PACE_LABELS[pace].label} · ${PACE_LABELS[pace].desc}`, targetStep: 5, icon: Compass },
                    { label: "Preferences", value: [TRAVEL_MODES.find((m) => m.id === travelMode)?.label, dietary !== "none" ? dietary.replace("_", " ") : null, mobilityFriendly ? "Step-free" : null].filter(Boolean).join(" · "), targetStep: 7, icon: Footprints },
                  ].map((row) => {
                    const Icon = row.icon;
                    return (
                      <button key={row.label} type="button" onClick={() => goToStep(row.targetStep)} className="glass-card group flex items-start justify-between rounded-2xl p-3.5 text-left">
                        <div className="flex items-start gap-2.5"><Icon className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" /><div><div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{row.label}</div><div className="mt-0.5 text-xs font-semibold text-zinc-900">{row.value}</div></div></div>
                        <Pencil className="h-3.5 w-3.5 shrink-0 text-zinc-300 group-hover:text-teal-700" />
                      </button>
                    );
                  })}
                </div>
                <button type="button" onClick={() => goToStep(1)} className="glass-card mt-2.5 flex w-full items-center justify-between rounded-2xl p-3.5 text-left">
                  <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">States / Regions:</span>{selectedStates.map((st) => <span key={st} className="rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">{st}</span>)}</div>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-zinc-300" />
                </button>
                <button type="button" onClick={() => goToStep(6)} className="glass-card mt-2.5 flex w-full items-center justify-between rounded-2xl p-3.5 text-left">
                  <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">Interests:</span>{interests.map((i) => <span key={i} className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">{INTEREST_LABELS[i]}</span>)}</div>
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-zinc-300" />
                </button>
              </div>
            )}
          </div>
          {error && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">{error}</div>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/60 bg-white/30 px-5 py-4 sm:px-8">
          <button type="button" onClick={() => step > 0 && goToStep(step - 1)} disabled={step === 0 || submitting} className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-white/80 disabled:opacity-40"><ArrowLeft className="h-3.5 w-3.5" />Back</button>
          <div className="hidden text-[11px] text-zinc-400 sm:block">{step < totalSteps - 1 ? "Select your answer, then press Next" : "Everything is editable afterward"}</div>
          {step < totalSteps - 1 ? (
            <button type="button" onClick={() => void handleNext()} className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white">{step === 7 ? "Review" : "Next"}<ArrowRight className="h-3.5 w-3.5" /></button>
          ) : (
            <button type="button" onClick={handleSubmit} disabled={submitting} className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-60">
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" />Building itinerary...</> : <><Sparkles className="h-3.5 w-3.5" />Generate my itinerary</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
