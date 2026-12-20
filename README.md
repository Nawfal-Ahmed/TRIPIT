# TRIPIT — Grounded AI Trip Planner (MERN Stack)

Full-stack **MERN** application (**MongoDB** + **Express.js** + **React.js** + **Node.js**). Users enter trip preferences through a step-by-step frosted-glass carousel and get an editable, shareable, day-by-day itinerary curated from real places with an interactive photo-pinned map.

## Project Structure

```text
TRIPIT/
├── client/          # React 19 + Vite + Tailwind CSS + MapLibre GL + @dnd-kit
├── server/          # Node.js + Express.js + Mongoose + MongoDB + Zod
│   └── .env         # MongoDB URI + optional AI/Places API keys (gitignored)
├── docs/            # Project plan
└── package.json     # Runs both server (:5000) and client (:5173) together
```

## Quick Start

1. Make sure MongoDB is running locally (default `mongodb://127.0.0.1:27017/tripit`), **or** paste your MongoDB Atlas URI into `server/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/tripit
   ```
2. Install dependencies (if not already installed):
   ```powershell
   npm run install:all
   ```
3. Start both backend and frontend together:
   ```powershell
   npm run dev
   ```
4. Open **http://localhost:5173** *(Express API runs on `http://localhost:5000` and Vite proxies `/api/*` automatically)*.

## Adding Live AI & Places API Keys

Edit `server/.env` (copied from [server/.env.example](./server/.env.example)):

- **AI Curator** (optional — auto-selected in priority order, falls back to deterministic geo-cluster curation):
  - `GEMINI_API_KEY`
  - `OPENAI_API_KEY`
  - `ANTHROPIC_API_KEY`
- **Places Data** (optional — auto-selected in priority order, falls back to 6-city demo catalog):
  - `GOOGLE_PLACES_API_KEY`
  - `GEOAPIFY_API_KEY`

Restart `npm run dev` after editing `server/.env`.

## Key Features
- 9-step frosted-glass carousel (**Country → States/Regions → Dates → Travelers → Budget → Pace → Interests → Preferences → Review**), advancing only on **Next**.
- Country-scoped region verification & spelling correction (local gazetteer + OpenStreetMap Nominatim).
- Split-view locked workspace with full-bleed **MapLibre GL** map and `56×56px` photo-over-number pins.
- Separate **Itinerary** (visiting sites only), **Food**, **Stay**, and **Travel** tabs with drag-and-drop reordering, stop locking, swaps, and day regeneration.
- Cached 4-tier real venue photo lookup (Wikipedia → Wikimedia Commons → dish/category fallbacks).
- MongoDB-backed user authentication (`scrypt` + `HttpOnly` sessions) with per-user saved trips in the top-right profile menu.
- Privacy-stripped share links (`/share/:token`) plus PDF print, `.ics`, Markdown, JSON, and Google Maps route exports.
