import { useMemo } from "react";
import { Car, ChevronLeft, ChevronRight, Plane, TrainFront } from "lucide-react";
import { cn, createDayColor, formatShortDate } from "../lib/utils.js";

function ModeIcon({ mode, className = "h-2.5 w-2.5" }) {
  if (mode === "flight") return <Plane className={className} />;
  if (mode === "train") return <TrainFront className={className} />;
  return <Car className={className} />;
}

export function DayNavigator({ days, activeDayId, onSelectDay }) {
  const activeIdx = Math.max(0, days.findIndex((d) => d.id === activeDayId));
  const activeDay = days[activeIdx] ?? days[0];

  const groups = useMemo(() => {
    const out = [];
    for (const day of days) {
      const label = day.regionHub || day.region || "";
      const last = out[out.length - 1];
      if (last && last.label === label) {
        last.days.push(day);
      } else {
        out.push({ label, region: day.region || "", days: [day] });
      }
    }
    return out;
  }, [days]);

  const hasMultipleRegions = useMemo(
    () => new Set(days.map((d) => d.region || d.regionHub).filter(Boolean)).size > 1,
    [days]
  );

  if (!days.length) return null;

  const canPrev = activeIdx > 0;
  const canNext = activeIdx < days.length - 1;

  return (
    <div className="no-print shrink-0 border-b border-white/60 bg-white/30 px-4 py-2.5 sm:px-5 space-y-2">
      {/* Row 1: Prev / Jump-to-Day Dropdown / Next */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => canPrev && onSelectDay(days[activeIdx - 1].id)}
          aria-label="Previous day"
          className="glass-pill flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-700 hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="relative min-w-0 flex-1">
          <span
            className="pointer-events-none absolute left-2.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full"
            style={{ backgroundColor: createDayColor(activeDay.dayNumber) }}
          />
          <select
            value={activeDay.id}
            onChange={(e) => onSelectDay(e.target.value)}
            aria-label="Select day"
            className="glass-input h-8 w-full cursor-pointer appearance-none rounded-lg pl-7 pr-7 text-xs font-semibold text-zinc-900 outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            {days.map((d) => {
              const loc = d.regionHub || d.region;
              const transferTag = d.travelFromPrev
                ? ` · ${d.travelFromPrev.mode === "flight" ? "Flight" : d.travelFromPrev.mode === "train" ? "Train" : "Drive"}`
                : "";
              return (
                <option key={d.id} value={d.id}>
                  Day {d.dayNumber} of {days.length} · {formatShortDate(d.date)}
                  {loc ? ` · ${loc}` : ""}
                  {transferTag}
                </option>
              );
            })}
          </select>
          <ChevronRight className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rotate-90 text-zinc-500" />
        </div>

        <button
          type="button"
          disabled={!canNext}
          onClick={() => canNext && onSelectDay(days[activeIdx + 1].id)}
          aria-label="Next day"
          className="glass-pill flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-700 hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Row 2: Compact wrapping pills — all days visible at a glance, zero horizontal scrolling */}
      {hasMultipleRegions ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {groups.map((group, gIdx) => (
            <div
              key={`${group.label}-${gIdx}`}
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/75 bg-white/45 px-1.5 py-1"
            >
              {group.label && (
                <span className="max-w-[92px] truncate px-1 text-[10px] font-semibold text-zinc-500" title={group.region || group.label}>
                  {group.label}
                </span>
              )}
              {group.days.map((day) => {
                const active = day.id === activeDay.id;
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => onSelectDay(day.id)}
                    title={`Day ${day.dayNumber} · ${formatShortDate(day.date)}${day.region ? ` · ${day.region}` : ""}${day.travelFromPrev ? ` · Travel from ${day.travelFromPrev.fromHub}` : ""}`}
                    className={cn(
                      "inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-colors",
                      active
                        ? "bg-zinc-900 text-white shadow-xs"
                        : "bg-white/75 text-zinc-700 hover:bg-white"
                    )}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: createDayColor(day.dayNumber) }}
                    />
                    <span>D{day.dayNumber}</span>
                    {day.travelFromPrev && (
                      <ModeIcon
                        mode={day.travelFromPrev.mode}
                        className={cn("h-2.5 w-2.5", active ? "text-amber-300" : "text-amber-600")}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {days.map((day) => {
            const active = day.id === activeDay.id;
            return (
              <button
                key={day.id}
                type="button"
                onClick={() => onSelectDay(day.id)}
                title={`Day ${day.dayNumber} · ${formatShortDate(day.date)}${day.theme ? ` · ${day.theme}` : ""}`}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors",
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white shadow-xs"
                    : "border-white/75 bg-white/60 text-zinc-700 hover:bg-white/95"
                )}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: createDayColor(day.dayNumber) }}
                />
                <span>D{day.dayNumber}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
