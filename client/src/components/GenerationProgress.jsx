import { AlertCircle, CheckCircle2, Compass, Loader2 } from "lucide-react";
import { cn } from "../lib/utils.js";

const STAGES = [
  { id: "normalize", label: "Day skeleton & constraints", desc: "Mapping dates, pace, and meal windows" },
  { id: "retrieve", label: "Finding real places", desc: "Querying grounded venues & caching metadata" },
  { id: "filter", label: "Filtering & clustering", desc: "Deduplicating, scoring, and grouping zones" },
  { id: "curate", label: "Curating & sequencing", desc: "Selecting unique stops with balanced pacing" },
  { id: "validate", label: "Validating hours & routes", desc: "Verifying IDs, opening windows, and travel legs" },
];

const ORDER = { normalize: 0, retrieve: 1, filter: 2, curate: 3, validate: 4, done: 5, error: -1 };

export function GenerationProgress({ destinationName, event, error, onRetry }) {
  const currentIdx = event ? ORDER[event.stage] ?? 0 : 0;
  const progress = event?.progress ?? 8;

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-xl flex-col items-center justify-center px-4 py-12">
      <div className="glass-panel w-full rounded-3xl p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Compass className="h-5 w-5 animate-pulse" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-zinc-900">Curating {destinationName.split(",")[0]}</h1>
            <p className="text-xs text-zinc-500">{event?.detail || "App handles structure; curation selects real places."}</p>
          </div>
        </div>
        <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-white/40">
          <div className={cn("h-full origin-left rounded-full transition-transform duration-300", error ? "bg-rose-500" : "bg-teal-700")} style={{ transform: `scaleX(${Math.min(1, Math.max(0.08, progress / 100))})` }} />
        </div>
        <div className="space-y-3">
          {STAGES.map((stage, idx) => {
            const done = currentIdx > idx;
            const active = !error && currentIdx === idx;
            return (
              <div key={stage.id} className={cn("flex items-start gap-3 rounded-xl px-3.5 py-2.5", active ? "glass-card-active" : done ? "glass-card opacity-90" : "border border-transparent opacity-50")}>
                <div className="mt-0.5 shrink-0">
                  {done ? <CheckCircle2 className="h-4.5 w-4.5 text-teal-700" /> : active ? <Loader2 className="h-4.5 w-4.5 animate-spin text-teal-700" /> : <span className="block h-4 w-4 rounded-full border-2 border-zinc-300" />}
                </div>
                <div>
                  <div className="text-xs font-semibold text-zinc-900">{stage.label}</div>
                  <div className="text-[11px] text-zinc-500">{stage.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
        {error && (
          <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div className="text-xs text-rose-800"><div className="font-semibold">Generation interrupted</div><p className="mt-0.5">{error}</p></div>
            </div>
            {onRetry && <button type="button" onClick={onRetry} className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700">Try again</button>}
          </div>
        )}
      </div>
    </div>
  );
}
