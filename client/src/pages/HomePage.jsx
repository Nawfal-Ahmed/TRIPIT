import { useEffect, useState } from "react";
import { Navbar } from "../components/Navbar.jsx";
import { TripBriefForm } from "../components/TripBriefForm.jsx";

export default function HomePage() {
  const [statusInfo, setStatusInfo] = useState({ placesProvider: "demo", curatorProvider: "deterministic", isDemoMode: true });

  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setStatusInfo(d); })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-transparent">
      <Navbar dataSourceBadge={statusInfo.isDemoMode ? "MERN · Demo Catalog" : `MERN · ${statusInfo.placesProvider}`} />
      <TripBriefForm statusInfo={statusInfo} />
    </div>
  );
}
