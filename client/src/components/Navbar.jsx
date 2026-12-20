import { Link } from "react-router-dom";
import { Compass, Plus } from "lucide-react";
import { ProfileMenu } from "./ProfileMenu.jsx";

export function Navbar({ rightSlot, dataSourceBadge, fullWidth = false }) {
  return (
    <header className="no-print glass-nav sticky top-0 z-30 shrink-0">
      <div className={`mx-auto flex h-14 items-center justify-between gap-4 px-4 sm:px-6 ${fullWidth ? "w-full" : "max-w-[1440px]"}`}>
        <div className="flex items-center gap-3">
          <Link to="/" className="group flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700/90 text-white shadow-sm ring-1 ring-white/40 transition-colors group-hover:bg-teal-800">
              <Compass className="h-4.5 w-4.5" />
            </span>
            <span className="text-base font-bold tracking-tight text-zinc-900">TRIPIT</span>
          </Link>
          {dataSourceBadge && (
            <span className="glass-pill hidden items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
              {dataSourceBadge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {rightSlot ?? (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900/90 px-3 py-1.5 text-xs font-semibold text-white shadow-sm ring-1 ring-white/20 transition-colors hover:bg-zinc-900"
            >
              <Plus className="h-3.5 w-3.5" />
              New Trip
            </Link>
          )}
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
