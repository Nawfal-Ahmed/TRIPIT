import { CurationOutputSchema } from "../lib/schemas.js";
import { haversineMeters } from "../lib/utils.js";

function buildCompactCandidatePayload(candidates) {
  return candidates.map((c) => ({
    id: c.candidateId,
    name: c.name,
    category: c.category,
    region: c.region || undefined,
    zone: c.zone || c.neighborhood || "central",
    slots: c.slotHints,
    tags: c.interestTags,
    price: c.priceLevel,
    rating: c.rating,
    durMin: c.typicalDurationMin,
    openDays: c.openingHours ? c.openingHours.map((h) => h.day) : [0, 1, 2, 3, 4, 5, 6],
    desc: c.description?.slice(0, 90),
  }));
}

function buildSystemPrompt() {
  return [
    "You are TRIPIT's itinerary curator. The app already fetched verified real places.",
    "STRICT RULES:",
    "1. Select ONLY from the provided candidate `id` values. Never invent places or IDs.",
    "2. Never reuse the same candidate `id` across days or within a day.",
    "3. Respect each candidate's `openDays` (0=Sun..6=Sat) for the day's dayOfWeek.",
    "4. Keep each day geographically coherent (same zone or adjacent neighborhoods).",
    "5. STRICTLY match `slotType` to each candidate's `category` and `slots`: use `breakfast`/`cafe` ONLY for cafes/bakeries, `lunch`/`dinner` ONLY for restaurants/food markets/bars, `nightlife` ONLY for bars/pubs/clubs, and `activity` for all museums, basilicas, landmarks, parks, and attractions. NEVER place a museum, church, monument, or landmark in a meal slot (`breakfast`/`lunch`/`dinner`/`cafe`).",
    "6. Write concise, helpful 1-sentence `rationale` explaining why the stop fits this trip.",
    "7. Return strictly valid JSON matching the requested schema.",
    "8. Include EVERY requested `dayNumber` in `days` (never skip or omit a day). Every day MUST include at least 2 visiting-site `activity` stops.",
    "9. MULTI-REGION RULE: If a day specifies a `region`, you MUST select ONLY candidates whose `region` exactly matches that day's `region`. Never mix places from two different regions/states on the same day. On a day with `travelFromPrev`, mention the arrival naturally in the day's theme.",
  ].join("\n");
}

function buildUserPrompt(ctx) {
  const usable = ctx.candidates.filter((c) => !ctx.excludedPlaceIds.has(c.providerPlaceId));
  const regionNames = Array.from(new Set(ctx.days.map((d) => d.region).filter(Boolean)));
  let balancedCandidates;
  if (regionNames.length > 1) {
    const perRegionSites = Math.max(14, Math.floor(60 / regionNames.length));
    const perRegionFood = Math.max(10, Math.floor(38 / regionNames.length));
    balancedCandidates = regionNames.flatMap((reg) => {
      const regPool = usable.filter((c) => c.region === reg);
      const sites = regPool.filter((c) => c.slotHints?.includes("activity"));
      const food = regPool.filter((c) => !c.slotHints?.includes("activity"));
      return [...sites.slice(0, perRegionSites), ...food.slice(0, perRegionFood)];
    });
  } else {
    const sites = usable.filter((c) => c.slotHints?.includes("activity"));
    const food = usable.filter((c) => !c.slotHints?.includes("activity"));
    balancedCandidates = [...sites.slice(0, 55), ...food.slice(0, 35)];
  }
  return JSON.stringify(
    {
      destination: ctx.destinationName,
      orderedRegions: regionNames,
      preferredStates: ctx.constraints?.preferredStates ?? [],
      budgetTier: ctx.budgetTier,
      pace: ctx.pace,
      interests: ctx.interests,
      constraints: ctx.constraints,
      days: ctx.days.map((d) => ({
        dayNumber: d.dayNumber,
        date: d.date,
        dayOfWeek: d.dayOfWeek,
        region: d.region || undefined,
        regionHub: d.regionHub || undefined,
        travelFromPrev: d.travelFromPrev?.summary || undefined,
        targetStops: d.targetStops,
        slotPlan: d.slotPlan,
        lockedStops: (d.lockedStops ?? []).map((s) => ({
          name: s.displayName,
          slotType: s.slotType,
          startTime: s.startTime,
        })),
      })),
      candidates: buildCompactCandidatePayload(balancedCandidates),
      ...(ctx.repairFeedback?.length ? { REPAIR_ERRORS_TO_FIX: ctx.repairFeedback } : {}),
    },
    null,
    2
  );
}

function buildDayTheme(dayNumber, neighborhood, stops, candidates) {
  const tags = new Set();
  for (const s of stops) {
    const c = candidates.find((x) => x.candidateId === s.candidateId);
    if (!c) continue;
    if (c.category.includes("museum")) tags.add("Art & Culture");
    else if (c.category.includes("park") || c.category.includes("nature")) tags.add("Parks & Scenery");
    else if (c.category.includes("market")) tags.add("Local Flavors");
    else if (c.category.includes("landmark") || c.category.includes("architecture")) tags.add("Iconic Sights");
    else if (c.category.includes("shopping")) tags.add("Design & Markets");
  }
  const tag = Array.from(tags)[0] ?? (dayNumber === 1 ? "Highlights" : "Exploration");
  return `${neighborhood} ${tag}`;
}

class DeterministicCurator {
  name = "deterministic";
  model = "geo-cluster-v1";

  async curate(ctx) {
    const usedIds = new Set(ctx.excludedPlaceIds);
    const available = ctx.candidates.filter((c) => !usedIds.has(c.providerPlaceId));

    const zoneBuckets = new Map();
    for (const c of available) {
      const zone = c.zone || c.neighborhood || "Central";
      const list = zoneBuckets.get(zone) ?? [];
      list.push(c);
      zoneBuckets.set(zone, list);
    }

    const sortedZones = Array.from(zoneBuckets.entries()).sort((a, b) => {
      const sumA = a[1].reduce((acc, c) => acc + (c.score ?? 1), 0);
      const sumB = b[1].reduce((acc, c) => acc + (c.score ?? 1), 0);
      return sumB - sumA;
    });

    const daysOutput = [];
    ctx.days.forEach((day, dayIdx) => {
      const regionPool = day.region
        ? available.filter((c) => c.region === day.region)
        : available;
      const dayAvailable = regionPool.length > 0 ? regionPool : available;
      const dayZones = new Map();
      for (const c of dayAvailable) {
        const zone = c.zone || c.neighborhood || day.regionHub || "Central";
        const list = dayZones.get(zone) ?? [];
        list.push(c);
        dayZones.set(zone, list);
      }
      const daySortedZones = Array.from(dayZones.entries()).sort((a, b) => {
        const sumA = a[1].reduce((acc, c) => acc + (c.score ?? 1), 0);
        const sumB = b[1].reduce((acc, c) => acc + (c.score ?? 1), 0);
        return sumB - sumA;
      });
      const zoneIdx = day.regionDayIndex ? day.regionDayIndex - 1 : dayIdx;
      const anchorZone = daySortedZones[zoneIdx % Math.max(1, daySortedZones.length)]?.[0] ?? (day.regionHub || sortedZones[0]?.[0] || "Central");
      const anchorList = dayZones.get(anchorZone) ?? dayAvailable;
      const anchorPoint = anchorList[0] ?? dayAvailable[0];
      const stops = [];
      let lastPoint = anchorPoint ? { lat: anchorPoint.lat, lng: anchorPoint.lng } : null;

      for (const desiredSlot of day.slotPlan) {
        const pool = dayAvailable.filter((c) => !usedIds.has(c.providerPlaceId));
        if (pool.length === 0) break;
        const openPool = pool.filter(
          (c) => !c.openingHours?.length || c.openingHours.some((w) => w.day === day.dayOfWeek)
        );
        const toScore = openPool.length > 0 ? openPool : pool;

        const targetHourMin =
          desiredSlot === "breakfast" ? 540 : desiredSlot === "lunch" ? 750 : desiredSlot === "cafe" ? 900 : desiredSlot === "dinner" ? 1110 : desiredSlot === "nightlife" ? 1200 : 660;

        let best = null;
        let bestValue = -Infinity;
        for (const cand of toScore) {
          let v = (cand.score ?? 1) * 10;
          if (cand.slotHints.includes(desiredSlot)) v += 42;
          else if (desiredSlot === "lunch") {
            if (cand.slotHints.includes("dinner") && cand.category === "restaurant") v += 24;
            else if (cand.category === "food_market" || cand.category === "cafe") v += 14;
            else v -= 55;
          } else if (desiredSlot === "dinner") {
            if (cand.slotHints.includes("lunch") && cand.category === "restaurant") v += 24;
            else if (cand.slotHints.includes("nightlife")) v += 16;
            else v -= 55;
          } else if (desiredSlot === "breakfast") {
            if (cand.slotHints.includes("cafe")) v += 30;
            else v -= 55;
          } else if (desiredSlot === "nightlife") {
            if (cand.slotHints.includes("dinner") && cand.category === "restaurant") v += 10;
            else v -= 40;
          } else if (desiredSlot === "cafe") {
            if (cand.slotHints.includes("breakfast")) v += 20;
            else v -= 30;
          } else if (desiredSlot === "activity") {
            if (cand.slotHints.includes("activity")) v += 28;
            else v -= 20;
          }

          const todaysWindow = cand.openingHours?.find((w) => w.day === day.dayOfWeek);
          if (todaysWindow) {
            const [oh, om] = todaysWindow.open.split(":").map(Number);
            const [ch, cm] = todaysWindow.close.split(":").map(Number);
            if (targetHourMin < oh * 60 + om || targetHourMin + Math.min(45, cand.typicalDurationMin) > ch * 60 + cm) {
              v -= 35;
            }
          }

          if ((cand.zone || cand.neighborhood) === anchorZone) v += 16;
          if (lastPoint) {
            const distKm = haversineMeters(lastPoint.lat, lastPoint.lng, cand.lat, cand.lng) / 1000;
            v -= Math.min(28, distKm * 4.2);
          }

          if (v > bestValue) {
            bestValue = v;
            best = cand;
          }
        }

        if (!best) continue;
        usedIds.add(best.providerPlaceId);
        lastPoint = { lat: best.lat, lng: best.lng };

        const actualSlot = best.slotHints.includes(desiredSlot)
          ? desiredSlot
          : desiredSlot === "lunch" && best.slotHints.includes("cafe")
          ? "cafe"
          : best.slotHints.find((s) => s !== "custom" && !(desiredSlot !== "breakfast" && s === "breakfast")) ??
            best.slotHints.find((s) => s !== "custom") ??
            desiredSlot;

        const matchedInterests = best.interestTags
          .filter((t) => ctx.interests.includes(t))
          .slice(0, 2)
          .map((t) => t.replace(/_/g, " "));
        const base = best.description
          ? best.description.replace(/\.$/, "")
          : `Well-rated ${best.category.replace(/_/g, " ")} in ${best.neighborhood || "the area"}`;
        const suffix = matchedInterests.length
          ? ` Great fit for ${matchedInterests.join(" & ")}.`
          : ` Fits your ${ctx.budgetTier} ${ctx.pace} plan.`;

        stops.push({
          candidateId: best.candidateId,
          slotType: actualSlot,
          estimatedDurationMin: best.typicalDurationMin,
          rationale: `${base}.${suffix}`.slice(0, 250),
        });
      }

      if (stops.length > 0) {
        const counts = new Map();
        for (const s of stops) {
          const cand = ctx.candidates.find((c) => c.candidateId === s.candidateId);
          const n = cand?.neighborhood || anchorZone;
          counts.set(n, (counts.get(n) ?? 0) + 1);
        }
        const topNeighborhood = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? anchorZone;
        daysOutput.push({
          dayNumber: day.dayNumber,
          theme: buildDayTheme(day.dayNumber, topNeighborhood, stops, ctx.candidates),
          neighborhood: topNeighborhood,
          stops,
        });
      }
    });

    return {
      output: {
        title: `${ctx.days.length}-Day ${ctx.destinationName.split(",")[0]} Itinerary`,
        days: daysOutput,
      },
      provider: this.name,
      model: this.model,
      inputTokens: 0,
      outputTokens: 0,
    };
  }
}

class GeminiCurator {
  name = "gemini";
  constructor(apiKey, model) {
    this.apiKey = apiKey;
    this.model = model || "gemini-3.5-flash-lite";
  }

  async curate(ctx) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const prompt = `${buildSystemPrompt()}\n\nOutput JSON shape:\n{"title": string, "days": [{"dayNumber": number, "theme": string, "neighborhood": string, "stops": [{"candidateId": string, "slotType": "breakfast"|"lunch"|"dinner"|"cafe"|"activity"|"nightlife", "estimatedDurationMin": number, "rationale": string}]}]}\n\nInput:\n${buildUserPrompt(ctx)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini API failed: ${res.status}`);
    const data = await res.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) throw new Error("Gemini returned empty content");
    return {
      output: CurationOutputSchema.parse(JSON.parse(raw)),
      provider: this.name,
      model: this.model,
      inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
    };
  }
}

class OpenAICurator {
  name = "openai";
  constructor(apiKey, model) {
    this.apiKey = apiKey;
    this.model = model || "gpt-4o-mini";
  }

  async curate(ctx) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: "json_object" },
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content: `${buildSystemPrompt()}\nRespond strictly as JSON: {"title": string, "days": [{"dayNumber": number, "theme": string, "neighborhood": string, "stops": [{"candidateId": string, "slotType": "breakfast"|"lunch"|"dinner"|"cafe"|"activity"|"nightlife", "estimatedDurationMin": number, "rationale": string}]}]}`,
          },
          { role: "user", content: buildUserPrompt(ctx) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API failed: ${res.status}`);
    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) throw new Error("OpenAI returned empty content");
    return {
      output: CurationOutputSchema.parse(JSON.parse(raw)),
      provider: this.name,
      model: this.model,
      inputTokens: data.usage?.prompt_tokens ?? 0,
      outputTokens: data.usage?.completion_tokens ?? 0,
    };
  }
}

class AnthropicCurator {
  name = "anthropic";
  constructor(apiKey, model) {
    this.apiKey = apiKey;
    this.model = model || "claude-3-5-sonnet-latest";
  }

  async curate(ctx) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": this.apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 4096,
        system: `${buildSystemPrompt()}\nReturn ONLY raw JSON (no markdown fences) matching the schema.`,
        messages: [{ role: "user", content: buildUserPrompt(ctx) }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API failed: ${res.status}`);
    const data = await res.json();
    const raw = data.content?.find((c) => c.type === "text")?.text?.trim();
    if (!raw) throw new Error("Anthropic returned empty content");
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
    return {
      output: CurationOutputSchema.parse(JSON.parse(cleaned)),
      provider: this.name,
      model: this.model,
      inputTokens: data.usage?.input_tokens ?? 0,
      outputTokens: data.usage?.output_tokens ?? 0,
    };
  }
}

export function getCuratorLLM() {
  if (process.env.GEMINI_API_KEY) return new GeminiCurator(process.env.GEMINI_API_KEY, process.env.GEMINI_MODEL);
  if (process.env.OPENAI_API_KEY) return new OpenAICurator(process.env.OPENAI_API_KEY, process.env.OPENAI_MODEL);
  if (process.env.ANTHROPIC_API_KEY) return new AnthropicCurator(process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_MODEL);
  return new DeterministicCurator();
}

export function getDeterministicFallbackCurator() {
  return new DeterministicCurator();
}
