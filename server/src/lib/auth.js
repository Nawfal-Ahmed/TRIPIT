import crypto from "node:crypto";
import { User } from "../models/User.js";
import { Session } from "../models/Session.js";

export const SESSION_COOKIE_NAME = "tripit_session";
const SESSION_TTL_DAYS = 30;

function hashPassword(password, saltHex) {
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, keyHex] = String(stored || "").split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function serializeUser(doc) {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    avatarUrl: doc.avatarUrl ?? null,
    authProvider: doc.authProvider ?? "local",
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

export async function createUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) throw new Error("An account with this email already exists.");
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(password),
    authProvider: "local",
  });
  return serializeUser(user);
}

export async function authenticateUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).lean();
  if (!user) return null;
  if (!user.passwordHash) {
    throw new Error("This account uses Google Sign-In. Please click Continue with Google.");
  }
  if (!verifyPassword(password, user.passwordHash)) return null;
  return serializeUser(user);
}

export async function verifyGoogleIdToken(idToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error("Google Sign-In is not configured. Add GOOGLE_CLIENT_ID to server/.env.");
  }
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  if (!res.ok) {
    throw new Error("Invalid or expired Google sign-in token.");
  }
  const payload = await res.json();
  const validIssuer =
    payload.iss === "https://accounts.google.com" || payload.iss === "accounts.google.com";
  if (!validIssuer || payload.aud !== clientId) {
    throw new Error("Google token audience mismatch.");
  }
  if (payload.email_verified !== "true" && payload.email_verified !== true) {
    throw new Error("Google email address is not verified.");
  }
  if (payload.exp && Number(payload.exp) * 1000 < Date.now()) {
    throw new Error("Google token has expired.");
  }
  return {
    googleId: payload.sub,
    email: String(payload.email).toLowerCase(),
    name: payload.name || String(payload.email).split("@")[0],
    avatarUrl: payload.picture || null,
  };
}

export async function findOrCreateGoogleUser({ googleId, email, name, avatarUrl }) {
  let user = await User.findOne({ googleId });
  if (!user) {
    user = await User.findOne({ email });
    if (user) {
      // Link existing email account to Google
      user.googleId = googleId;
      if (!user.avatarUrl && avatarUrl) user.avatarUrl = avatarUrl;
      await user.save();
    } else {
      user = await User.create({
        name,
        email,
        googleId,
        avatarUrl,
        passwordHash: null,
        authProvider: "google",
      });
    }
  } else if (avatarUrl && user.avatarUrl !== avatarUrl) {
    user.avatarUrl = avatarUrl;
    await user.save();
  }
  return serializeUser(user.toObject());
}

export async function createSession(userId) {
  const token = crypto.randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000);
  await Session.create({ token, userId, expiresAt });
  return { token, expiresAt };
}

export async function deleteSession(token) {
  if (!token) return;
  await Session.deleteOne({ token });
}

export async function getUserFromRequest(req) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token) return null;
  const session = await Session.findOne({ token }).lean();
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) {
    if (session) await Session.deleteOne({ token });
    return null;
  }
  const user = await User.findById(session.userId).lean();
  return user ? serializeUser(user) : null;
}
