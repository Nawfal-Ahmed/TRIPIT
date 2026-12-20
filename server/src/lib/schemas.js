import { z } from "zod";

export const BUDGET_TIERS = ["budget", "moderate", "upscale", "luxury"];
export const PACES = ["relaxed", "balanced", "packed"];
export const INTERESTS = [
  "food",
  "museums",
  "architecture",
  "nightlife",
  "nature",
  "shopping",
  "hidden_gems",
  "family",
];
export const SLOT_TYPES = ["breakfast", "lunch", "dinner", "cafe", "activity", "nightlife", "custom"];
export const TRAVEL_MODES = ["walk", "transit", "drive"];

export const TripConstraintsSchema = z.object({
  withKids: z.boolean().optional().default(false),
  mobilityFriendly: z.boolean().optional().default(false),
  dietary: z.enum(["none", "vegetarian", "vegan", "halal", "gluten_free"]).optional().default("none"),
  travelMode: z.enum(TRAVEL_MODES).optional().default("walk"),
  lodgingArea: z.string().max(120).optional().default(""),
  regionBases: z.record(z.string().trim().min(1).max(120), z.string().max(120)).optional().default({}),
  preferredStates: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  dailyBudgetUsd: z.number().int().positive().max(10000).optional(),
  groupSize: z.number().int().min(1).max(20).optional().default(2),
});

export const CreateTripInputSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    destinationName: z.string().trim().min(2).max(120),
    destLat: z.number().min(-90).max(90),
    destLng: z.number().min(-180).max(180),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    budgetTier: z.enum(BUDGET_TIERS).default("moderate"),
    pace: z.enum(PACES).default("balanced"),
    interests: z.array(z.enum(INTERESTS)).min(1, "Pick at least one interest").max(8),
    constraints: TripConstraintsSchema.optional().default({
      withKids: false,
      mobilityFriendly: false,
      dietary: "none",
      travelMode: "walk",
      lodgingArea: "",
      preferredStates: [],
      groupSize: 2,
    }),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
    path: ["endDate"],
  })
  .refine(
    (d) => {
      const start = new Date(`${d.startDate}T00:00:00Z`).getTime();
      const end = new Date(`${d.endDate}T00:00:00Z`).getTime();
      const days = Math.floor((end - start) / 86_400_000) + 1;
      return days >= 1 && days <= 14;
    },
    { message: "Trips support 1 to 14 days", path: ["endDate"] }
  );

export const UpdateTripInputSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  budgetTier: z.enum(BUDGET_TIERS).optional(),
  pace: z.enum(PACES).optional(),
  interests: z.array(z.enum(INTERESTS)).min(1).max(8).optional(),
  constraints: TripConstraintsSchema.partial().optional(),
});

export const CreateItemInputSchema = z.object({
  dayId: z.string().min(1),
  providerPlaceId: z.string().nullable().optional(),
  displayName: z.string().trim().min(1).max(160),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  category: z.string().trim().min(1).max(60).default("custom"),
  slotType: z.enum(SLOT_TYPES).default("custom"),
  durationMin: z.number().int().min(15).max(600).default(60),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  position: z.number().int().min(0).optional(),
  priceLevel: z.number().int().min(0).max(4).nullable().optional(),
  estimatedCostUsd: z.number().min(0).optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  address: z.string().max(240).optional(),
  mapsUrl: z.string().max(500).optional(),
  neighborhood: z.string().max(120).optional(),
  rationale: z.string().max(500).optional().default(""),
  userNotes: z.string().max(1000).optional().default(""),
  isLocked: z.boolean().optional().default(true),
  source: z.enum(["ai", "user"]).optional().default("user"),
});

export const UpdateItemInputSchema = z.object({
  displayName: z.string().trim().min(1).max(160).optional(),
  dayId: z.string().min(1).optional(),
  position: z.number().int().min(0).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  durationMin: z.number().int().min(15).max(600).optional(),
  slotType: z.enum(SLOT_TYPES).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  rationale: z.string().max(500).optional(),
  userNotes: z.string().max(1000).optional(),
  isLocked: z.boolean().optional(),
  providerPlaceId: z.string().nullable().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  priceLevel: z.number().int().min(0).max(4).nullable().optional(),
  estimatedCostUsd: z.number().min(0).optional(),
  rating: z.number().min(0).max(5).nullable().optional(),
  address: z.string().max(240).optional().nullable(),
  mapsUrl: z.string().max(500).optional().nullable(),
  neighborhood: z.string().max(120).optional().nullable(),
  source: z.enum(["ai", "user"]).optional(),
});

export const ReorderItemsInputSchema = z.object({
  days: z.array(
    z.object({
      dayId: z.string().min(1),
      itemIds: z.array(z.string().min(1)),
    })
  ),
});

export const CurationOutputSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  days: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1).max(14),
        theme: z.string().min(2).max(100),
        neighborhood: z.string().min(2).max(100),
        stops: z
          .array(
            z.object({
              candidateId: z.string().min(1),
              slotType: z.enum(["breakfast", "lunch", "dinner", "cafe", "activity", "nightlife"]),
              estimatedDurationMin: z.number().int().min(20).max(240),
              rationale: z.string().min(5).max(260),
            })
          )
          .min(1)
          .max(10),
      })
    )
    .min(1)
    .max(14),
});
