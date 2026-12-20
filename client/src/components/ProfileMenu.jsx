import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Loader2, LogOut, Trash2, User, X } from "lucide-react";
import { formatDateRange } from "../lib/utils.js";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function loadGoogleScript() {
  if (document.getElementById("google-gsi-client")) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.id = "google-gsi-client";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export function ProfileMenu() {
  const [user, setUser] = useState(null);
  const [trips, setTrips] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");

  const [googleConfig, setGoogleConfig] = useState({ enabled: false, clientId: null });
  const googleBtnRef = useRef(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const menuRef = useRef(null);

  const loadSessionAndTrips = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      if (!meRes.ok) return;
      const meData = await meRes.json();
      setUser(meData.user);
      if (meData.user) {
        const tripsRes = await fetch("/api/trips", { credentials: "include", cache: "no-store" });
        if (tripsRes.ok) {
          const tData = await tripsRes.json();
          setTrips(tData.trips ?? []);
        }
      } else {
        setTrips([]);
      }
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadSessionAndTrips();
    fetch("/api/auth/google/config")
      .then((r) => (r.ok ? r.json() : { enabled: false, clientId: null }))
      .then((cfg) => setGoogleConfig(cfg))
      .catch(() => {});

    const handler = () => loadSessionAndTrips();
    window.addEventListener("tripit-auth-change", handler);
    return () => window.removeEventListener("tripit-auth-change", handler);
  }, [loadSessionAndTrips]);

  // Render official Google Identity Services button when modal opens & GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!authModalOpen || !googleConfig.enabled || !googleConfig.clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;
        window.google.accounts.id.initialize({
          client_id: googleConfig.clientId,
          callback: async (response) => {
            setError(null);
            setBusy(true);
            try {
              const res = await fetch("/api/auth/google", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ credential: response.credential }),
              });
              const data = await res.json();
              if (!res.ok) {
                setError(data.error || "Google Sign-In failed.");
                return;
              }
              setAuthModalOpen(false);
              await loadSessionAndTrips();
              window.dispatchEvent(new Event("tripit-auth-change"));
              setOpen(true);
            } catch {
              setError("Network error during Google Sign-In.");
            } finally {
              setBusy(false);
            }
          },
        });
        googleBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          width: 310,
          text: authMode === "register" ? "signup_with" : "continue_with",
        });
      })
      .catch(() => {
        if (!cancelled) setError("Could not load Google Sign-In script.");
      });
    return () => {
      cancelled = true;
    };
  }, [authModalOpen, googleConfig, authMode, loadSessionAndTrips]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = authMode === "register" ? { name, email, password } : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Authentication failed.");
      setAuthModalOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      await loadSessionAndTrips();
      window.dispatchEvent(new Event("tripit-auth-change"));
      setOpen(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
    setTrips([]);
    setOpen(false);
    window.dispatchEvent(new Event("tripit-auth-change"));
  }

  async function handleDeleteTrip(id) {
    const res = await fetch(`/api/trips/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) setTrips((prev) => prev.filter((t) => t.id !== id));
  }

  const initials = user
    ? user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")
    : "";

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            if (!user && loaded) {
              setError(null);
              setAuthModalOpen(true);
            } else {
              const next = !open;
              setOpen(next);
              if (next) loadSessionAndTrips();
            }
          }}
          className={
            user
              ? "flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-teal-700 text-xs font-bold text-white shadow-sm ring-2 ring-white/80 transition-transform hover:scale-105"
              : "glass-pill flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-white hover:text-teal-800"
          }
          title={user ? `${user.name} — Saved trips & profile` : "Sign in to view saved trips"}
        >
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          ) : user ? (
            initials || <User className="h-4 w-4" />
          ) : (
            <User className="h-4 w-4" />
          )}
        </button>

        {open && user && (
          <div className="glass-dropdown absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl">
            <div className="border-b border-zinc-200/70 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-700 text-xs font-bold text-white">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-zinc-900">{user.name}</div>
                  <div className="truncate text-xs text-zinc-500">{user.email}</div>
                </div>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto overscroll-contain p-3">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Your Trips</span>
                <span className="font-mono text-[10px] text-zinc-400">{trips.length}</span>
              </div>

              {trips.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-300/80 bg-white/50 p-4 text-center">
                  <Compass className="mx-auto mb-1.5 h-5 w-5 text-zinc-400" />
                  <p className="text-xs font-medium text-zinc-700">No saved trips yet</p>
                  <p className="mt-0.5 text-[11px] text-zinc-500">Trips you generate while signed in appear here.</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {trips.map((trip) => (
                    <div
                      key={trip.id}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/60 p-2.5 transition-colors hover:border-teal-300 hover:bg-white"
                    >
                      <Link to={`/trips/${trip.id}`} onClick={() => setOpen(false)} className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-zinc-900 group-hover:text-teal-800">{trip.title}</div>
                        <div className="truncate text-[11px] text-zinc-500">{trip.destinationName} · {trip.dayCount}d</div>
                        <div className="font-mono text-[10px] text-zinc-400">{formatDateRange(trip.startDate, trip.endDate)}</div>
                      </Link>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button type="button" onClick={() => handleDeleteTrip(trip.id)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <Link to={`/trips/${trip.id}`} onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-teal-700 hover:bg-teal-50">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-zinc-200/70 bg-white/40 px-3 py-2.5">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>

      {authModalOpen &&
        createPortal(
          <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4">
            <div className="glass-panel w-full max-w-sm overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between border-b border-white/60 px-5 py-4">
                <div>
                  <h2 className="text-sm font-bold text-zinc-900">{authMode === "login" ? "Sign in to TRIPIT" : "Create your account"}</h2>
                  <p className="text-[11px] text-zinc-500">Save & reopen your previous trips from the profile icon.</p>
                </div>
                <button type="button" onClick={() => setAuthModalOpen(false)} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/70">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5">
                {/* Google Sign-In Section */}
                {googleConfig.enabled ? (
                  <div className="flex justify-center" ref={googleBtnRef} />
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setError(
                        "Add GOOGLE_CLIENT_ID to server/.env (from Google Cloud Console) and restart npm run dev to activate Google Sign-In."
                      )
                    }
                    className="glass-card flex w-full items-center justify-center gap-2.5 rounded-full py-2.5 text-xs font-semibold text-zinc-800"
                  >
                    <GoogleIcon />
                    Continue with Google
                  </button>
                )}

                <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                  <span className="h-px flex-1 bg-zinc-300/60" />
                  <span>or continue with email</span>
                  <span className="h-px flex-1 bg-zinc-300/60" />
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/70 bg-white/45 p-1">
                    <button type="button" onClick={() => { setAuthMode("login"); setError(null); }} className={`rounded-lg py-1.5 text-xs font-semibold ${authMode === "login" ? "bg-teal-700 text-white" : "text-zinc-600"}`}>Sign in</button>
                    <button type="button" onClick={() => { setAuthMode("register"); setError(null); }} className={`rounded-lg py-1.5 text-xs font-semibold ${authMode === "register" ? "bg-teal-700 text-white" : "text-zinc-600"}`}>Sign up</button>
                  </div>
                  {authMode === "register" && (
                    <input required type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-900 outline-none" />
                  )}
                  <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-900 outline-none" />
                  <input required type="password" minLength={authMode === "register" ? 6 : 1} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={authMode === "register" ? "Password (6+ chars)" : "Password"} className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-900 outline-none" />
                  {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</div>}
                  <button type="submit" disabled={busy} className="glass-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white disabled:opacity-60">
                    {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {authMode === "login" ? "Sign in" : "Create account"}
                  </button>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
