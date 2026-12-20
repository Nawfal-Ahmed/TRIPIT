import "dotenv/config";
import dns from "node:dns";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import authRouter from "./routes/auth.js";
import tripsRouter from "./routes/trips.js";
import placesRouter from "./routes/places.js";
import regionsRouter from "./routes/regions.js";
import { getSharedTripByToken } from "./lib/repository.js";
import { getPlacesProvider } from "./providers/places.js";
import { getCuratorLLM } from "./providers/curator.js";

const app = express();
const PORT = Number(process.env.PORT || 5000);
const CLIENT_ORIGINS = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/tripit";

app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || CLIENT_ORIGINS.includes(origin.replace(/\/+$/, ""))) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

app.get("/api/status", (_req, res) => {
  const places = getPlacesProvider();
  const curator = getCuratorLLM();
  res.json({
    stack: "MERN (MongoDB + Express + React + Node)",
    dbState: mongoose.connection.readyState === 1 ? "connected" : "connecting",
    placesProvider: places.name,
    curatorProvider: curator.name,
    curatorModel: curator.model,
    isDemoMode: places.name === "demo",
  });
});

app.use("/api/auth", authRouter);
app.use("/api/trips", tripsRouter);
app.use("/api/places", placesRouter);
app.use("/api/regions", regionsRouter);

app.get("/api/shared/:token", async (req, res) => {
  const trip = await getSharedTripByToken(req.params.token);
  if (!trip) return res.status(404).json({ error: "Shared itinerary not found or revoked" });
  res.json({ trip });
});

async function start() {
  try {
    try {
      await mongoose.connect(MONGODB_URI);
    } catch (err) {
      if (MONGODB_URI.startsWith("mongodb+srv://") && String(err?.message).includes("querySrv")) {
        console.warn("Local DNS refused SRV lookup; retrying with public DNS (8.8.8.8, 1.1.1.1)...");
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
        await mongoose.connect(MONGODB_URI);
      } else {
        throw err;
      }
    }
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
    app.listen(PORT, () => {
      console.log(`TRIPIT Express server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  }
}

start();
