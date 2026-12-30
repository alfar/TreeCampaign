import { FlagIcon } from "@heroicons/react/24/solid";
import type { Stop } from "../api/models/stop";

/** Marks banner stops as a special case; renders nothing for tree stops. */
export function BannerBadge({ stop }: { stop: Pick<Stop, "kind"> }) {
  if (stop.kind !== "Banner") return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-medium"
      title="Banner – tag det ned og tag det med"
    >
      <FlagIcon className="w-3.5 h-3.5" aria-hidden="true" />
      Banner
    </span>
  );
}
