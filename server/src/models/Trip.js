import mongoose from "mongoose";

const warningSchema = new mongoose.Schema(
  {
    code: String,
    severity: { type: String, enum: ["info", "warning", "error"], default: "info" },
    message: String,
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema({
  providerPlaceId: { type: String, default: null },
  displayName: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  category: { type: String, default: "activity" },
  slotType: {
    type: String,
    enum: ["breakfast", "lunch", "dinner", "cafe", "activity", "nightlife", "custom"],
    default: "activity",
  },
  neighborhood: { type: String, default: null },
  address: { type: String, default: null },
  mapsUrl: { type: String, default: null },
  priceLevel: { type: Number, default: null },
  estimatedCostUsd: { type: Number, default: null },
  rating: { type: Number, default: null },
  position: { type: Number, default: 0 },
  startTime: { type: String, default: "09:00" },
  durationMin: { type: Number, default: 60 },
  travelToNextMin: { type: Number, default: null },
  travelToNextMeters: { type: Number, default: null },
  rationale: { type: String, default: "" },
  userNotes: { type: String, default: "" },
  source: { type: String, enum: ["ai", "user"], default: "ai" },
  isLocked: { type: Boolean, default: false },
  warnings: { type: [warningSchema], default: [] },
});

const travelFromPrevSchema = new mongoose.Schema(
  {
    fromName: String,
    fromHub: String,
    toName: String,
    toHub: String,
    distanceKm: Number,
    mode: { type: String, enum: ["drive", "train", "flight"] },
    durationMin: Number,
    durationLabel: String,
    summary: String,
    advice: String,
  },
  { _id: false }
);

const daySchema = new mongoose.Schema({
  dayNumber: { type: Number, required: true },
  date: { type: String, required: true },
  theme: { type: String, default: "" },
  neighborhood: { type: String, default: "" },
  region: { type: String, default: "" },
  regionHub: { type: String, default: "" },
  regionLat: { type: Number, default: null },
  regionLng: { type: Number, default: null },
  travelFromPrev: { type: travelFromPrevSchema, default: null },
  items: { type: [itemSchema], default: [] },
});

const constraintsSchema = new mongoose.Schema(
  {
    withKids: { type: Boolean, default: false },
    mobilityFriendly: { type: Boolean, default: false },
    dietary: {
      type: String,
      enum: ["none", "vegetarian", "vegan", "halal", "gluten_free"],
      default: "none",
    },
    travelMode: { type: String, enum: ["walk", "transit", "drive"], default: "walk" },
    lodgingArea: { type: String, default: "" },
    regionBases: { type: Map, of: String, default: () => ({}) },
    preferredStates: { type: [String], default: [] },
    dailyBudgetUsd: { type: Number, default: undefined },
    groupSize: { type: Number, default: 2 },
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    title: { type: String, required: true },
    destinationName: { type: String, required: true },
    destLat: { type: Number, required: true },
    destLng: { type: Number, required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    budgetTier: {
      type: String,
      enum: ["budget", "moderate", "upscale", "luxury"],
      default: "moderate",
    },
    pace: { type: String, enum: ["relaxed", "balanced", "packed"], default: "balanced" },
    interests: { type: [String], default: [] },
    constraints: { type: constraintsSchema, default: () => ({}) },
    status: { type: String, enum: ["draft", "generating", "ready", "error"], default: "draft" },
    dataSource: { type: String, enum: ["google", "geoapify", "osm", "demo"], default: "demo" },
    curatorSource: {
      type: String,
      enum: ["gemini", "openai", "anthropic", "deterministic"],
      default: "deterministic",
    },
    days: { type: [daySchema], default: [] },
  },
  { timestamps: true }
);

export const Trip = mongoose.models.Trip || mongoose.model("Trip", tripSchema);
