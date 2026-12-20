import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { Navbar } from "../components/Navbar.jsx";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-transparent">
      <Navbar />
      <div className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="glass-panel w-full rounded-3xl p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700/90 text-white shadow-sm"><Compass className="h-6 w-6" /></div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-teal-800">404 · Not found</p>
          <h1 className="mt-2 text-xl font-bold text-zinc-900">This itinerary wandered off the map</h1>
          <p className="mt-2 text-xs text-zinc-600">The trip or share link may have been deleted or rotated.</p>
          <Link to="/" className="glass-btn-primary mt-6 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white">
            <ArrowLeft className="h-3.5 w-3.5" />Plan a new trip
          </Link>
        </div>
      </div>
    </div>
  );
}
