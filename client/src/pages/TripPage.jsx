import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { TripWorkspace } from "../components/TripWorkspace.jsx";
import NotFoundPage from "./NotFoundPage.jsx";

export default function TripPage() {
  const { id } = useParams();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setMissing(false);
    fetch(`/api/trips/${id}`, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) {
          if (active) setMissing(true);
          return;
        }
        const data = await r.json();
        if (active) setTrip(data.trip);
      })
      .catch(() => { if (active) setMissing(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-transparent">
        <div className="glass-panel rounded-2xl px-6 py-4 text-xs font-semibold text-zinc-700">Loading itinerary...</div>
      </div>
    );
  }
  if (missing || !trip) return <NotFoundPage />;
  return <TripWorkspace key={trip.id} initialTrip={trip} />;
}
