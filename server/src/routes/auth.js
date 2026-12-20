import { Router } from "express";
import { z } from "zod";
import {
  authenticateUser,
  createSession,
  createUser,
  deleteSession,
  findOrCreateGoogleUser,
  getUserFromRequest,
  SESSION_COOKIE_NAME,
  verifyGoogleIdToken,
} from "../lib/auth.js";

const router = Router();

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(6, "Use at least 6 characters").max(120),
});

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

function getCookieOptions(extra = {}) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...extra,
  };
}

function setSessionCookie(res, session) {
  res.cookie(SESSION_COOKIE_NAME, session.token, getCookieOptions({ expires: session.expiresAt }));
}

router.get("/me", async (req, res) => {
  try {
    const user = await getUserFromRequest(req);
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/google/config", (_req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || null;
  res.json({ enabled: Boolean(clientId), clientId });
});

router.post("/google", async (req, res) => {
  try {
    const credential = req.body?.credential;
    if (!credential || typeof credential !== "string") {
      return res.status(400).json({ error: "Missing Google credential token." });
    }
    const profile = await verifyGoogleIdToken(credential);
    const user = await findOrCreateGoogleUser(profile);
    const session = await createSession(user.id);
    setSessionCookie(res, session);
    res.json({ user });
  } catch (err) {
    const status = String(err.message).includes("not configured") ? 503 : 401;
    res.status(status).json({ error: err.message });
  }
});

router.post("/register", async (req, res) => {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid account details" });
    }
    const user = await createUser(parsed.data);
    const session = await createSession(user.id);
    setSessionCookie(res, session);
    res.status(201).json({ user });
  } catch (err) {
    const status = String(err.message).includes("already exists") ? 409 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Enter a valid email and password." });
    }
    const user = await authenticateUser(parsed.data.email, parsed.data.password);
    if (!user) return res.status(401).json({ error: "Incorrect email or password." });
    const session = await createSession(user.id);
    setSessionCookie(res, session);
    res.json({ user });
  } catch (err) {
    const status = String(err.message).includes("Google Sign-In") ? 400 : 500;
    res.status(status).json({ error: err.message });
  }
});

router.post("/logout", async (req, res) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (token) await deleteSession(token);
    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions());
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
