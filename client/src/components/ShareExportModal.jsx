import { useState } from "react";
import { Calendar, Check, Copy, ExternalLink, FileCode2, FileText, Link2, Printer, RefreshCw, X } from "lucide-react";
import { buildGoogleMapsDayRouteUrl } from "../lib/utils.js";

export function ShareExportModal({ trip, initialTab = "share", onClose, onTripUpdated }) {
  const [tab, setTab] = useState(initialTab);
  const [shareUrl, setShareUrl] = useState(() =>
    trip.activeShareLink ? `${window.location.origin}/share/${trip.activeShareLink.token}` : null
  );
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleGenerateShare(rotate = false) {
    setCreating(true);
    try {
      const res = await fetch(`/api/trips/${trip.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rotate }),
      });
      if (res.ok) {
        const data = await res.json();
        setShareUrl(data.url);
        onTripUpdated({ ...trip, activeShareLink: data.shareLink });
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 p-4">
      <div className="glass-panel w-full max-w-lg overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-white/60 bg-white/25 px-5 py-4">
          <div className="flex gap-4">
            <button type="button" onClick={() => setTab("share")} className={`text-sm font-semibold ${tab === "share" ? "text-teal-700" : "text-zinc-500"}`}>Share Link</button>
            <button type="button" onClick={() => setTab("export")} className={`text-sm font-semibold ${tab === "export" ? "text-teal-700" : "text-zinc-500"}`}>Export Itinerary</button>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/70"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-5">
          {tab === "share" ? (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-zinc-600">Create an unlisted, read-only link for friends or family. Personal notes are stripped automatically.</p>
              {shareUrl ? (
                <div className="space-y-3">
                  <div className="glass-input flex items-center gap-2 rounded-xl p-2">
                    <Link2 className="ml-1 h-4 w-4 shrink-0 text-teal-700" />
                    <input readOnly value={shareUrl} className="w-full bg-transparent font-mono text-xs text-zinc-800 outline-none" />
                    <button type="button" onClick={handleCopy} className="glass-btn-primary inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white">
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <a href={shareUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline">Open public view<ExternalLink className="h-3 w-3" /></a>
                    <button type="button" onClick={() => handleGenerateShare(true)} disabled={creating} className="inline-flex items-center gap-1 font-medium text-zinc-500 hover:text-zinc-900">
                      <RefreshCw className={`h-3 w-3 ${creating ? "animate-spin" : ""}`} />Rotate link
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => handleGenerateShare(false)} disabled={creating} className="glass-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-semibold text-white disabled:opacity-60">
                  <Link2 className="h-4 w-4" />{creating ? "Creating link..." : "Create read-only share link"}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button type="button" onClick={() => { onClose(); setTimeout(() => window.print(), 120); }} className="glass-card flex items-center gap-3 rounded-2xl p-3 text-left">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800"><Printer className="h-4 w-4" /></span>
                  <div><div className="text-xs font-semibold text-zinc-900">Print / PDF</div><div className="text-[11px] text-zinc-500">Clean printable sheet</div></div>
                </button>
                <a href={`/api/trips/${trip.id}/export?format=ics`} className="glass-card flex items-center gap-3 rounded-2xl p-3 text-left">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-800"><Calendar className="h-4 w-4" /></span>
                  <div><div className="text-xs font-semibold text-zinc-900">Calendar (.ics)</div><div className="text-[11px] text-zinc-500">Apple / Google Calendar</div></div>
                </a>
                <a href={`/api/trips/${trip.id}/export?format=md`} className="glass-card flex items-center gap-3 rounded-2xl p-3 text-left">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800"><FileText className="h-4 w-4" /></span>
                  <div><div className="text-xs font-semibold text-zinc-900">Markdown (.md)</div><div className="text-[11px] text-zinc-500">Notion / Obsidian</div></div>
                </a>
                <a href={`/api/trips/${trip.id}/export?format=json`} className="glass-card flex items-center gap-3 rounded-2xl p-3 text-left">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700"><FileCode2 className="h-4 w-4" /></span>
                  <div><div className="text-xs font-semibold text-zinc-900">JSON backup</div><div className="text-[11px] text-zinc-500">Full structured data</div></div>
                </a>
              </div>
              <div className="border-t border-white/60 pt-3">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Google Maps Day Routes</div>
                <div className="flex flex-wrap gap-2">
                  {trip.days.map((day) => {
                    const url = buildGoogleMapsDayRouteUrl(day.items.map((i) => ({ name: i.displayName, lat: i.lat, lng: i.lng })));
                    return url ? (
                      <a key={day.id} href={url} target="_blank" rel="noreferrer" className="glass-pill inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-teal-800">
                        Day {day.dayNumber}<ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null;
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
