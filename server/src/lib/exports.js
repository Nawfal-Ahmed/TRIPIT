import { buildGoogleMapsDayRouteUrl, formatDistance, formatPriceLevel, formatShortDate, formatTime12h } from "./utils.js";

function escapeIcs(str) {
  return String(str || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDateTime(dateStr, timeStr) {
  const [y, m, d] = dateStr.split("-");
  const [hh, mm] = timeStr.split(":");
  return `${y}${m}${d}T${hh}${mm}00`;
}

function addMinutesToIcsDateTime(dateStr, timeStr, durationMin) {
  const dt = new Date(`${dateStr}T${timeStr}:00Z`);
  dt.setUTCMinutes(dt.getUTCMinutes() + durationMin);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  const hh = String(dt.getUTCHours()).padStart(2, "0");
  const mm = String(dt.getUTCMinutes()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}00`;
}

export function generateIcs(trip) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//TRIPIT//Trip Planner//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcs(trip.title)}`,
  ];
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  for (const day of trip.days) {
    for (const item of day.items) {
      const desc = [item.rationale];
      if (item.userNotes) desc.push(`Notes: ${item.userNotes}`);
      if (item.mapsUrl) desc.push(`Maps: ${item.mapsUrl}`);
      lines.push(
        "BEGIN:VEVENT",
        `UID:${item.id}@tripit.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${toIcsDateTime(day.date, item.startTime)}`,
        `DTEND:${addMinutesToIcsDateTime(day.date, item.startTime, item.durationMin)}`,
        `SUMMARY:${escapeIcs(item.displayName)}`,
        `LOCATION:${escapeIcs(item.address || item.neighborhood || trip.destinationName)}`,
        `GEO:${item.lat};${item.lng}`,
        `DESCRIPTION:${escapeIcs(desc.filter(Boolean).join("\n"))}`,
        "END:VEVENT"
      );
    }
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function generateMarkdown(trip) {
  const lines = [
    `# ${trip.title}`,
    `**Destination:** ${trip.destinationName}  `,
    `**Dates:** ${trip.startDate} to ${trip.endDate}  `,
    `**Style:** ${trip.budgetTier} · ${trip.pace} pace · ${(trip.interests || []).join(", ")}`,
    "",
  ];
  for (const day of trip.days) {
    const mapsRoute = buildGoogleMapsDayRouteUrl(
      day.items.map((i) => ({ name: i.displayName, lat: i.lat, lng: i.lng }))
    );
    lines.push(`## Day ${day.dayNumber}: ${day.theme || day.neighborhood}${day.region ? ` — ${day.region}` : ""} (${formatShortDate(day.date)})`);
    if (day.travelFromPrev?.summary) {
      lines.push(`> **Inter-region transfer:** ${day.travelFromPrev.summary}`);
      if (day.travelFromPrev.advice) lines.push(`> ${day.travelFromPrev.advice}`);
      lines.push("");
    }
    if (mapsRoute) lines.push(`[Open Day ${day.dayNumber} route in Google Maps](${mapsRoute})`);
    lines.push("");
    for (const item of day.items) {
      const meta = [formatPriceLevel(item.priceLevel), `${item.durationMin} min`, item.neighborhood]
        .filter(Boolean)
        .join(" · ");
      lines.push(
        `- **${formatTime12h(item.startTime)} — ${item.displayName}**${item.rating ? ` · ★ ${item.rating.toFixed(1)}` : ""}${meta ? ` (${meta})` : ""}`
      );
      if (item.rationale) lines.push(`  ${item.rationale}`);
      if (item.userNotes) lines.push(`  *Note:* ${item.userNotes}`);
      if (item.travelToNextMin) {
        lines.push(`  ↳ *${item.travelToNextMin} min (${formatDistance(item.travelToNextMeters)}) to next stop*`);
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function generateMapsLinksPayload(trip) {
  return {
    title: trip.title,
    days: trip.days.map((d) => ({
      dayNumber: d.dayNumber,
      date: d.date,
      theme: d.theme,
      url: buildGoogleMapsDayRouteUrl(
        d.items.map((i) => ({ name: i.displayName, lat: i.lat, lng: i.lng }))
      ),
    })),
  };
}
