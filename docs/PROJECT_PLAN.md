# Trip Planner (TRIPIT): Full Project Plan

## 1. Concept

Users enter trip parameters (destination, dates, budget, interests, pace, and constraints) and get a day-by-day itinerary they can edit, share, and export. The AI selects and sequences **real places** from grounded place APIs—so the app does the structural work (retrieval, validation, routing, scheduling, persistence) and the model does the curation (taste, pacing, variety, narrative fit). That keeps the product firmly in *utility* territory rather than "just a chatbot."

### Guiding Principles
- **Grounded by default:** Every AI-placed stop must resolve to a real, verified place ID from an external places provider—never free-text guesses.
- **Structure first, prose second:** The primary interface is a structured timeline + map, not a chat thread. AI rationale is concise per-stop metadata.
- **Editable & non-destructive:** Users own the itinerary. Manual edits and locked stops are always respected on partial regeneration.
- **Transparent constraints:** When hours conflict, transit is long, or budget gets tight, the app flags it clearly instead of hiding it.

---

## 2. Target Users, Scope & Non-Goals

### Primary Personas
| Persona | Need | Key Feature |
|---|---|---|
| **Weekend / Short-Trip Traveler** | Fast 2–5 day plan without opening 30 tabs | Quick brief → ready timeline + map in under 30s |
| **Detail-Oriented Planner** | Wants control over logistics, timing, and edits | Lock stops, drag/drop, swap alternatives, opening-hour warnings |
| **Group Organizer** | Needs to share the plan and get alignment | Shareable read-only link, PDF, calendar (`.ics`), Maps route links |

### MVP Scope vs. Post-MVP
| Area | v1 MVP | v1.1 Fast Follow | v2 Growth |
|---|---|---|---|
| **Trip Input** | Single city, dates (1–14 days), budget tier, interests, pace, travel group, dietary/accessibility flags | Arrival/departure times, lodging location anchor | Multi-city trips, flight/hotel paste/import |
| **Generation** | Grounded candidate fetch + AI curation + deterministic validation | Day-level & single-slot regeneration with locked stops | Multi-option drafts ("Relaxed" vs. "Packed") |
| **Workspace** | Day timeline + interactive map + basic budget estimate | Drag-and-drop reorder, swap with ranked alternatives, custom stops | Notes/attachments, transit mode toggle per leg |
| **Sharing** | Read-only public link (unlisted token) | Duplicate/remix a shared trip | Real-time multi-user editing & voting |
| **Export** | Printable PDF, Google Maps day links, `.ics` calendar | Markdown / plain text copy, JSON export | Offline PWA mobile pack |
| **Accounts** | Guest draft (local/ephemeral) + Auth to save/share | OAuth (Google) + saved trip dashboard | Teams/travel agencies, booking affiliate links |

### Explicit Non-Goals (v1)
- No open-ended chat UI as the main workflow.
- No live flight/hotel booking engine or payment processing.
- No custom scraped database of global POIs.
- No real-time GPS turn-by-turn navigation (handoff to Google/Apple Maps instead).

---

## 3. Core User Flows & UX Architecture

```mermaid
flowchart TD
    A["Landing / New Trip"] --> B["Trip Brief Form"]
    B --> C["Staged Generation Progress"]
    C --> D["Itinerary Workspace (Timeline + Map)"]
    D --> E["Edit: Reorder / Lock / Swap / Add"]
    E --> D
    D --> F["Regenerate Single Day or Slot"]
    F --> D
    D --> G["Share Link"]
    D --> H["Export (PDF / .ics / Maps Links)"]
```

### Key Screens
1. **Trip Brief Form (1 screen or 3-step compact wizard)**
   - Destination (geocoded autocomplete)
   - Dates (start/end; enforces sane max length in MVP, e.g., 14 days)
   - Budget level (`budget` / `moderate` / `upscale` / `luxury` or optional daily target)
   - Interests (multi-select chips: food, museums, architecture, nightlife, nature, shopping, hidden gems, family)
   - Pace (`relaxed` 3–4 stops/day, `balanced` 4–6, `packed` 6–8)
   - Constraints (traveling with kids, mobility needs, dietary preferences, optional hotel/base area)
2. **Generation Progress View**
   - Shows concrete pipeline stages instead of a generic spinner: *"Finding real places"* → *"Filtering & checking hours"* → *"Curating day-by-day sequence"* → *"Calculating travel times"*.
3. **Itinerary Workspace (Split View)**
   - **Left pane (Timeline):** Day tabs, ordered stop cards (time window, duration, category badge, price tier, rating, short "why this fits" note, travel time leg to next stop, lock/swap/delete/reorder controls, inline warnings).
   - **Right pane (Map):** Numbered pins per day matching timeline order, polyline route, click-to-sync highlight between pin and card.
   - **Top bar:** Trip summary, quick budget indicator, Undo/Redo, **Share**, **Export**.
4. **Swap / Add Drawer**
   - Shows ranked real-place alternatives near the slot (already grounded from the places provider or cached pool) so swapping is instant and needs zero LLM call unless requested.
5. **Share View & Exports**
   - Read-only responsive page with day tabs + map + "Copy to My Trips" button.
   - Exports: Print-friendly CSS → PDF, `.ics` (per stop with location & coords), Google Maps multi-stop route URLs per day, JSON backup.

---

## 4. System Architecture & Recommended Tech Stack

```mermaid
flowchart LR
    UI["Next.js App Router (React + TS)"] --> API["Route Handlers / Server Actions"]
    API --> DB["PostgreSQL (Prisma or Drizzle)"]
    API --> Places["Places Provider (Google Places New / Geoapify)"]
    API --> Routing["Routing / Distance Matrix"]
    API --> LLM["LLM Provider (Structured JSON Output)"]
    API --> Cache["Place & Query Cache (Postgres or Redis)"]
    API --> Auth["Auth (Auth.js or Supabase Auth)"]
```

### Recommended Stack (v1)
| Layer | Recommended Choice | Rationale |
|---|---|---|
| **Framework** | Next.js (App Router) + TypeScript | Unified full-stack codebase, SSR for share pages, streaming/route handlers |
| **Styling & UI** | Tailwind CSS + shadcn/ui + Lucide | Fast, accessible, clean travel-planner aesthetic without heavy boilerplate |
| **Drag & Drop** | `@dnd-kit/core` + `@dnd-kit/sortable` | Accessible reordering within and across days |
| **Database** | PostgreSQL + Drizzle ORM (or Supabase Postgres) | Strong relational modeling for days/items/runs, easy hosting |
| **Auth** | Supabase Auth or Auth.js (NextAuth) | Quick Google OAuth + magic link |
| **Validation** | Zod | Single source of truth for API inputs, LLM structured outputs, and DB writes |
| **Map UI** | MapLibre GL + OpenFreeMap/MapTiler (or Mapbox) | Low cost at scale, smooth pins/polylines; swap easily if using Google Maps |
| **Places Data** | Google Places API (New) *(see comparison below)* | Best global POI coverage, opening hours, price levels, ratings |
| **Routing** | Straight-line/Haversine for candidate clustering; Routing API for final leg times | Cuts API cost dramatically while keeping final schedule realistic |
| **LLM** | Structured-output capable model behind a thin provider adapter | Vendor-agnostic; strict JSON schema compliance |
| **PDF / Export** | Browser print stylesheet (MVP) or Playwright server PDF (v1.1); custom `.ics` generator | Zero heavy infra for MVP |

### Places & Maps Provider Trade-Offs
| Option | Coverage & Quality | Cost Profile | Caching / ToS Notes |
|---|---|---|---|
| **Google Places (New) + Maps JS** | Best-in-class global POIs, hours, reviews | Free monthly credits, then pay-per-request (use strict FieldMasks) | Strict storage rules—persist `place_id` long-term, avoid indefinite storage of rich fields |
| **Geoapify / OpenStreetMap + MapLibre** | Very good in Europe/major cities; thinner ratings/hours | Much cheaper, generous free tier | Flexible caching under ODbL attribution |
| **Foursquare Places API** | Strong dining/nightlife metadata | Moderate tiered pricing | Good hybrid fallback for food/cafe discovery |

> [!TIP]
> Wrap Places, Routing, and LLM calls behind internal interfaces (`PlacesProvider`, `RoutingProvider`, `CuratorLLM`). That keeps vendor lock-in near zero and lets you swap providers or mock them in automated tests.

---

## 5. The Real-Places Curation Pipeline (Core Differentiator)

Naive prompt-only trip planners hallucinate closed or fictional restaurants, bounce randomly across a city, and break when users edit them. TRIPIT uses a **5-stage grounded pipeline** where the app owns truth and structure.

```mermaid
sequenceDiagram
    participant U as User
    participant App as App Orchestrator
    participant P as Places API / Cache
    participant L as Curator LLM
    participant V as Validator & Router

    U->>App: Submit trip brief
    App->>P: Geocode destination + fetch candidate pools (with FieldMasks)
    P-->>App: Real places (IDs, coords, hours, price, rating, category)
    App->>App: Deduplicate, hard-filter, geo-cluster & score candidates
    App->>L: Compact candidate list + day skeleton + user preferences
    L-->>App: Structured JSON (place_id selections, order, durations, notes)
    App->>V: Verify IDs, check hours, compute leg distances/times
    alt Conflicts or invalid IDs found
        V->>L: Single targeted repair pass (with exact conflict list)
        L-->>V: Repaired slots
    end
    V-->>App: Validated itinerary + transparent warnings
    App-->>U: Render Timeline + Map
```

### Stage Details
1. **Normalize & Skeletonize (Deterministic)**
   - Compute number of days, default day hours (e.g., 09:00–21:00 adjusted by pace), meal windows (breakfast/lunch/dinner), and stop count targets per day.
   - Geocode destination center (and optional hotel/base anchor).
2. **Candidate Retrieval (Grounded & Cached)**
   - Issue targeted category searches mapped from user interests (e.g., `museum`, `landmark`, `park`, `restaurant`, `cafe`, `market`, `nightlife`).
   - Request only required fields (FieldMasks) to minimize cost and latency.
   - Target ~3–4× the needed stops (e.g., 45–80 strong candidates for a 4-day trip), capped to keep LLM context compact and high-signal.
3. **Filter, Deduplicate & Cluster (Deterministic)**
   - Remove permanently closed venues, low-review outliers, duplicates, and items outside a sensible radius.
   - Score candidates by interest match, budget fit, rating/review confidence, and diversity.
   - Optionally group nearby stops into neighborhood/geographic zones (simple grid/k-means clustering) so each day stays geographically coherent.
4. **AI Curation & Sequencing (LLM with Strict Schema)**
   - Pass compact candidate records (`id`, `name`, `category`, `zone`, `priceLevel`, `rating`, `typicalDurationHint`, `openDaysSummary`)—no raw bloated API blobs.
   - Instruct the model to: pick *only* from provided `candidate_id`s, never repeat a place, balance high/low energy across the day, respect meal windows, and write a concise 1–2 sentence rationale per stop.
5. **Validate, Route & Repair (Deterministic + Optional 1-Shot Fix)**
   - Verify 100% of returned `candidate_id`s exist in the candidate pool and are unique.
   - Map stops onto concrete clock windows using opening hours and estimated visit durations.
   - Compute travel times between consecutive stops (Haversine fast check → routing API for final legs).
   - Attach structured `warnings[]` (e.g., `"Tight transfer (28 min)"`, `"Closes at 17:00—verify entry time"`, `"Slightly above budget tier"`).
   - If any ID is invalid or a hard conflict occurs (e.g., scheduled while closed), run **at most 1 targeted repair call**; if still imperfect, keep valid items and surface a warning badge rather than failing the whole trip.

### Partial Regeneration (Keeping User Edits Safe)
- **"Swap this stop":** App queries nearest unused candidates in the same category/budget tier → instant swap picker UI (no LLM call required).
- **"Regenerate Day N":** Locked items (`is_locked = true`) and items used on other days are frozen; LLM only fills unlocked slots for Day N.

### Example Structured LLM Output Contract
```json
{
  "days": [
    {
      "dayNumber": 1,
      "theme": "Historic Core & Waterfront",
      "neighborhood": "Old Town",
      "stops": [
        {
          "candidateId": "cand_014",
          "slotType": "activity",
          "estimatedDurationMin": 90,
          "rationale": "Iconic Gothic architecture with quieter crowds in the morning."
        }
      ]
    }
  ]
}
```

---

## 6. Data Model & Database Schema

```mermaid
erDiagram
    USERS ||--o{ TRIPS : owns
    TRIPS ||--o{ DAYS : contains
    TRIPS ||--o{ SHARE_LINKS : exposes
    TRIPS ||--o{ GENERATION_RUNS : logs
    DAYS ||--o{ ITINERARY_ITEMS : schedules
    PLACES_CACHE ||--o{ ITINERARY_ITEMS : backs

    USERS {
        uuid id PK
        string email
        string name
        timestamp created_at
    }
    TRIPS {
        uuid id PK
        uuid user_id FK "nullable for guest"
        string title
        string destination_name
        float dest_lat
        float dest_lng
        date start_date
        date end_date
        string budget_tier
        string pace
        jsonb interests
        jsonb constraints
        string status "draft|generating|ready|error"
        timestamp updated_at
    }
    DAYS {
        uuid id PK
        uuid trip_id FK
        int day_number
        date date
        string theme
        string neighborhood
    }
    ITINERARY_ITEMS {
        uuid id PK
        uuid day_id FK
        string provider_place_id FK "nullable for custom user note"
        string display_name
        float lat
        float lng
        string category
        int position
        string start_time "HH:MM"
        int duration_min
        int travel_to_next_min
        int travel_to_next_meters
        string rationale
        string user_notes
        string source "ai|user"
        bool is_locked
        jsonb warnings
    }
    PLACES_CACHE {
        string provider_place_id PK
        string provider "google|geoapify|foursquare"
        string name
        float lat
        float lng
        string category
        int price_level
        float rating
        int review_count
        jsonb opening_hours
        string address
        string maps_url
        timestamp fetched_at
        timestamp expires_at
    }
    SHARE_LINKS {
        uuid id PK
        uuid trip_id FK
        string token UK "high-entropy slug"
        bool is_active
        timestamp created_at
        timestamp expires_at
    }
    GENERATION_RUNS {
        uuid id PK
        uuid trip_id FK
        string scope "full|day|repair"
        string status "running|succeeded|failed"
        string model
        int candidate_count
        int input_tokens
        int output_tokens
        int duration_ms
        int conflict_count
        string error_message
        timestamp created_at
    }
```

> [!IMPORTANT]
> Check your chosen Places provider's Terms of Service before populating `PLACES_CACHE` and `ITINERARY_ITEMS`. For Google Places, you may store `place_id` indefinitely, while derived content/lat-lng/hours have specific caching limits—refresh stale metadata via `place_id` rather than caching permanently.

---

## 7. API Surface

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/places/autocomplete?q=...` | Destination or custom-stop autocomplete |
| `POST` | `/api/trips` | Create trip from brief (validates with Zod) |
| `GET` | `/api/trips` | List current user's trips |
| `GET` | `/api/trips/:id` | Fetch full trip, days, items, and warnings |
| `PATCH` | `/api/trips/:id` | Update trip metadata/title/preferences |
| `DELETE` | `/api/trips/:id` | Delete trip |
| `POST` | `/api/trips/:id/generate` | Run full generation pipeline (streams progress via SSE or updates job status) |
| `POST` | `/api/trips/:id/days/:dayId/regenerate` | Regenerate unlocked items for a single day |
| `POST` | `/api/trips/:id/items` | Add custom or searched real place |
| `PATCH` | `/api/trips/:id/items/:itemId` | Edit time, duration, notes, lock state, or move |
| `POST` | `/api/trips/:id/items/reorder` | Batch persist drag-and-drop ordering across/within days |
| `DELETE` | `/api/trips/:id/items/:itemId` | Remove item and recompute day legs |
| `GET` | `/api/trips/:id/items/:itemId/alternatives` | Fetch ranked nearby real-place swap options |
| `POST` | `/api/trips/:id/share` | Create or rotate share token |
| `GET` | `/api/shared/:token` | Public read-only itinerary payload (stripped of private data) |
| `GET` | `/api/trips/:id/export?format=ics\|json\|md\|maps` | Download/generate export |

---

## 8. Guardrails, Cost Control & Compliance

### Hallucination & Quality Guardrails
- **Strict allow-list:** Reject any LLM item whose `candidateId` is not present in that run's retrieved candidate set.
- **No silent errors:** Missing hours, tight transfers, or permanently closed flags render visible warnings on the stop card.
- **Sparse-city fallback:** If primary category queries return fewer than needed stops, broaden radius or relax rating thresholds before invoking the LLM.

### Cost Control
- Request minimal **FieldMasks** on Places searches and cache normalized query results by `(geohash/lat-lng bucket, category, budget)`.
- Cap candidates sent to the LLM (45–80 compact records).
- Use Haversine distance during clustering; only call the routing/matrix API for the final selected itinerary sequence (and after user reorders, debounced).
- Rate-limit `/generate` and `/regenerate` per IP/user; require auth for higher quotas or share persistence.

### Security & Privacy
- Authorize every trip mutation against `trip.user_id` (or signed guest session cookie).
- Share tokens: cryptographically random (minimum 128-bit entropy), revocable.
- Strip emails, internal run telemetry, and private notes (unless opted in) from `/api/shared/:token`.
- Never expose provider API keys to the client; restrict any browser map key by HTTP referrer.

### Attribution & Licensing
- Display required map and places provider attributions clearly on the workspace, share page, and exports.

---

## 9. Non-Functional Requirements & Quality Evals

### Targets (MVP)
- **Generation latency:** P50 < 12s, P95 < 25s (with staged progress visible immediately).
- **UI interactions (reorder, lock, swap):** Optimistic updates; < 300ms perceived response.
- **Share page load:** SSR, fast initial load with graceful map lazy-loading.

### Automated Curation Eval Suite
Run a small benchmark of ~10–15 diverse test prompts (e.g., Tokyo 5 days balanced, Lisbon 3 days food/relaxed, Reykjavik 4 days nature, small town 2 days) on every prompt/model change and track:
1. **Valid real-place rate:** Target `100%` (hard gate)
2. **Duplicate place rate:** Target `0%` (hard gate)
3. **Opening-hours conflict rate:** Track & minimize (< 5%)
4. **Average daily transit distance/time:** Ensures geographic clustering works
5. **Budget tier alignment:** Fraction of priced stops matching target tier
6. **LLM schema compliance & repair-pass rate:** Track latency/cost regressions

---

## 10. Phased Development Roadmap

```mermaid
flowchart LR
    P0["Phase 0: Foundations & Spike"] --> P1["Phase 1: MVP Generation & View"]
    P1 --> P2["Phase 2: Editing & Regeneration"]
    P2 --> P3["Phase 3: Share & Export"]
    P3 --> P4["Phase 4: Hardening & Launch"]
    P4 --> P5["Phase 5: Post-MVP Growth"]
```

- **Phase 0 — Foundations & Pipeline Spike**
  - Initialize repo, TypeScript, Next.js, Tailwind, DB + schema migrations, Zod contracts.
  - Build provider adapters (`Places`, `Routing`, `LLM`) and run a standalone script generating 3 sample itineraries to validate quality and API cost before building heavy UI.
- **Phase 1 — MVP Generation & Split Workspace**
  - Trip Brief form + destination autocomplete.
  - Staged generation progress view backed by `POST /api/trips/:id/generate`.
  - Split-view workspace: Day timeline + synchronized interactive map + warning badges.
- **Phase 2 — Editing & Targeted Regeneration**
  - Drag-and-drop reorder with leg-time recalculation.
  - Lock/unlock items, edit duration/notes, delete, add custom or searched real place.
  - Swap drawer (grounded alternatives) + "Regenerate Day N" respecting locked items.
- **Phase 3 — Share & Export**
  - Unlisted share link creation, revocation, and SSR read-only view.
  - Printable PDF view, `.ics` calendar export, Google Maps daily route links, JSON export.
- **Phase 4 — Auth, Guardrails & Launch Readiness**
  - Auth flow + migrate guest draft to account on sign-in.
  - Rate limits, error recovery, empty/sparse-city fallbacks, mobile tab layout (`Timeline` / `Map` toggle).
  - Run automated eval suite and verify provider attribution + API key restrictions.
- **Phase 5 — Post-MVP Growth**
  - Trip duplication/remix, collaborative editing, multi-city itineraries, flight/hotel import, budget ledger.

---

## 11. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **Places/Maps API bill spikes** | High | FieldMasks, query caching, Haversine pre-clustering, per-user rate limits |
| **Slow or brittle LLM output** | Medium | Compact candidate payloads, strict JSON schema, 1-shot repair pass, streamed stage progress |
| **Poor results in smaller cities** | Medium | Adaptive radius/threshold widening + clear notice when candidate pool is thin |
| **Stale opening hours / closed venues** | Medium | Verify status at fetch time, show `"verify hours"` links/warnings, refresh stale cached items |
| **Mobile UX feels cramped** | Medium | Dedicated mobile toggle between List Timeline and full-screen Map with bottom sheet |
| **Provider ToS violations** | High | Isolate cache layer, store canonical `place_id` + short-lived metadata TTL, proper attribution |

---

## 12. Key Open Decisions Before Phase 0

1. **Places & Maps provider:** Start with **Google Places (New) + MapLibre** (best data + cheap map tiles), all-**Google**, or **Geoapify/OSM + MapLibre** (lowest API cost)?
2. **LLM provider:** Which model/API key do you want to wire first (Gemini, OpenAI, or Anthropic) behind the adapter?
3. **Database & hosting:** **Supabase** (Postgres + Auth together) or **local/Neon Postgres + Auth.js**?
4. **MVP auth strategy:** Allow **guest trip creation first** (frictionless demo) and prompt sign-in only to save/share, or require sign-in up front?
5. **Project copy:** Keep this plan solely as a workspace reference artifact, or also save it into `TRIPIT/docs/PROJECT_PLAN.md` when we start scaffolding?
