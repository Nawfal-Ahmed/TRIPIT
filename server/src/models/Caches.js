import mongoose from "mongoose";

const shareLinkSchema = new mongoose.Schema(
  {
    tripId: { type: mongoose.Schema.Types.ObjectId, ref: "Trip", required: true, index: true },
    token: { type: String, required: true, unique: true, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const generationRunSchema = new mongoose.Schema(
  {
    tripId: { type: mongoose.Schema.Types.ObjectId, ref: "Trip", required: true, index: true },
    scope: { type: String, enum: ["full", "day", "repair"], default: "full" },
    status: { type: String, enum: ["running", "succeeded", "failed"], default: "succeeded" },
    placesProvider: String,
    curatorProvider: String,
    model: String,
    candidateCount: { type: Number, default: 0 },
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    durationMs: { type: Number, default: 0 },
    conflictCount: { type: Number, default: 0 },
    repairTriggered: { type: Boolean, default: false },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

const placePhotoSchema = new mongoose.Schema({
  cacheKey: { type: String, required: true, unique: true, index: true },
  imageUrl: { type: String, default: null },
  source: { type: String, default: "none" },
  attribution: { type: String, default: null },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

const placeQueryCacheSchema = new mongoose.Schema({
  cacheKey: { type: String, required: true, unique: true, index: true },
  provider: String,
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const ShareLink = mongoose.models.ShareLink || mongoose.model("ShareLink", shareLinkSchema);
export const GenerationRun = mongoose.models.GenerationRun || mongoose.model("GenerationRun", generationRunSchema);
export const PlacePhoto = mongoose.models.PlacePhoto || mongoose.model("PlacePhoto", placePhotoSchema);
export const PlaceQueryCache = mongoose.models.PlaceQueryCache || mongoose.model("PlaceQueryCache", placeQueryCacheSchema);
