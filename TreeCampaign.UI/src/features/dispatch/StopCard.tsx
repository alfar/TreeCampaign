import Button from "../../components/Button";
import { abandonStop, reopenStop, unassignStop } from "../../shared/api/client";
import type { Stop } from "../../shared/api/models/stop";
import { BannerBadge } from "../../shared/components/BannerBadge";
import {
  CheckIcon,
  ExclamationTriangleIcon,
  MapPinIcon,
  QuestionMarkCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";

interface StopCardProps {
  campaignId: string;
  stop: Stop;
  teamName?: string;
  assignMode: boolean;
  /** Show the stop's state as text, for lists that mix states. */
  showState?: boolean;
  selected?: boolean;
  onToggleSelect?: (stopId: string) => any;
  onUpdateStop?: (stop: Stop) => any;
}

const stopStateLabels: Record<string, string> = {
  Unassigned: "Ikke tildelt",
  Assigned: "Tildelt",
  Unresolved: "Fejlet",
  Collected: "Opsamlet",
  Delivered: "Afleveret",
  Abandoned: "Opgivet",
};

export default function StopCard({
  campaignId,
  stop,
  teamName,
  selected,
  assignMode,
  showState,
  onToggleSelect,
  onUpdateStop,
}: StopCardProps) {

  const getStopIcon = (stopType: string) => {
    switch (stopType) {
      case "Unassigned":
        return <MapPinIcon className="w-8 h-8 text-blue-600" />;
      case "Assigned":
        return <QuestionMarkCircleIcon className="w-8 h-8 text-blue-600" />;
      case "Unresolved":
        return <ExclamationTriangleIcon className="w-8 h-8 text-red-600" />;
      case "Collected":
        return <CheckIcon className="w-8 h-8 text-green-600" />;
      case "Delivered":
        return <CheckIcon className="w-8 h-8 text-gray-200" />;
      case "Abandoned":
        return <XCircleIcon className="w-8 h-8 text-gray-400" />;
      default:
        return null;
    }
  };

  const getStopButtons = (stop: Stop) => {
    if (stop.stopType === "Assigned") {
      return (
        <Button
          className="flex-1 bg-green-600 hover:bg-green-700"
          onClick={() => unassignStop(campaignId, stop.id).then(onUpdateStop)}
        >
          Fjern
        </Button>
      );
    } else if (stop.stopType === "Unresolved") {
      return (
        <div className="flex gap-2">
          <Button
            className="flex-1 bg-green-600 hover:bg-green-700"
            onClick={() => reopenStop(campaignId, stop.id).then(onUpdateStop)}
          >
            Genåbn
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={() => abandonStop(campaignId, stop.id).then(onUpdateStop)}
          >
            Opgiv
          </Button>
        </div>
      );
    } else if (stop.stopType === "Collected") {
      return (
        <Button
          className="flex-1 bg-green-600 hover:bg-green-700"
          onClick={() => reopenStop(campaignId, stop.id).then(onUpdateStop)}
        >
          Genåbn
        </Button>
      );
    } else if (stop.stopType === "Abandoned") {
      return (
        <Button
          className="flex-1 bg-green-600 hover:bg-green-700"
          onClick={() => reopenStop(campaignId, stop.id).then(onUpdateStop)}
        >
          Genåbn
        </Button>
      );
    }
  };

  const className =
    "p-2 border rounded flex flex-row items-center gap-2 " +
    (selected ? "border-blue-200 bg-blue-100" : "border-gray-200");

  const content = (
    <>
      <div className="w-8">{getStopIcon(stop.stopType)}</div>
      <div className="w-full">
        <div className="flex justify-between">
          <h2 className="text-sm">{stop.address.displayName}</h2>
          <div className="text-sm">{stop.amount}</div>
        </div>
        {stop.kind === "Banner" && (
          <div className="mt-1">
            <BannerBadge stop={stop} />
          </div>
        )}
        {(showState || teamName) && (
          <div className="text-xs text-gray-500">
            {showState && (stopStateLabels[stop.stopType] ?? stop.stopType)}
            {showState && teamName && " · "}
            {teamName}
          </div>
        )}
        <div>{getStopButtons(stop)}</div>
      </div>
    </>
  );

  if (assignMode) {
    return (
      <label htmlFor={stop.id} className={className}>
        <input
          type="checkbox"
          id={stop.id}
          className="w-6 h-6"
          checked={selected}
          onChange={() => onToggleSelect && onToggleSelect(stop.id)}
        />
        {content}
      </label>
    );
  }

  return <div className={className}>{content}</div>;
}
