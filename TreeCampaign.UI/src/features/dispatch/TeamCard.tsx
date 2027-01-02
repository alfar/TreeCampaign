import type { Stop } from "../../shared/api/models/stop";
import {
  trailerCapacity,
  trailerSizeLabels,
  type Team,
} from "../../shared/api/models/team";
import { useState } from "react";
import StopCard from "./StopCard";
import ProgressBar from "../../components/ProgressBar";
import {
  QrCodeIcon,
  Bars2Icon,
  Bars3Icon,
  Bars4Icon,
  UsersIcon,
  PauseIcon,
  PlayIcon,
  ArrowUturnLeftIcon,
  ChevronDoubleRightIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";
import {
  clearTrailerFull,
  reopenStop,
  returnFromBreak,
  sendTeamOnBreak,
  unassignStop,
} from "../../shared/api/client";
import Button from "../../components/Button";
import ConfirmDialog from "../../components/ConfirmDialog";

interface TeamCardProps {
  campaignId: string;
  team: Team;
  stops: Stop[];
  assignMode: boolean;
  blocked?: boolean;
  onClick: (team: Team) => any;
  onUpdateStop?: (stop: Stop) => any;
  onUpdateTeam?: (team: Team) => any;
}

export default function TeamCard({
  campaignId,
  team,
  stops,
  assignMode,
  blocked = false,
  onClick,
  onUpdateStop,
  onUpdateTeam,
}: TeamCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [confirmingRelease, setConfirmingRelease] = useState(false);
  const [confirmingOverride, setConfirmingOverride] = useState(false);
  const counts = stops.reduce(
    (acc, stop) => {
      acc.total += stop.amount;
      switch (stop.stopType) {
        case "Assigned":
          acc.assigned += stop.amount;
          break;
        case "Unresolved":
          acc.unresolved += stop.amount;
          break;
        case "Collected":
          acc.collected += stop.amount;
          break;
        case "Delivered":
          acc.delivered += stop.amount;
          break;
      }
      return acc;
    },
    { assigned: 0, unresolved: 0, collected: 0, delivered: 0, total: 0 },
  );

  const estimatedCapacity =
    team.kind === "Trailer" && team.trailerSize
      ? trailerCapacity[team.trailerSize]
      : null;
  const estimatedLoad =
    counts.assigned + counts.collected + team.currentExtraTrees;
  const remainingRoom =
    estimatedCapacity !== null ? estimatedCapacity - estimatedLoad : null;
  const isNearOrOverCapacity = remainingRoom !== null && remainingRoom <= 0;

  const trailerSizeIcon: Record<
    NonNullable<Team["trailerSize"]>,
    typeof Bars2Icon
  > = {
    Small: Bars2Icon,
    Large: Bars3Icon,
    Boogie: Bars4Icon,
    Runner: UsersIcon,
  };
  const TeamKindIcon =
    team.kind === "Trailer" && team.trailerSize
      ? trailerSizeIcon[team.trailerSize]
      : UsersIcon;

  const statusBadge =
    team.status === "OnBreak" ? (
      <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full">
        Pause
      </span>
    ) : team.kind === "Trailer" && team.isTrailerFull ? (
      <span className="text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full">
        Trailer fuld
      </span>
    ) : null;

  const handleBreak = (e: React.MouseEvent) => {
    e.stopPropagation();
    sendTeamOnBreak(campaignId, team.id).then((updated) =>
      onUpdateTeam?.(updated),
    );
  };

  const handleResume = (e: React.MouseEvent) => {
    e.stopPropagation();
    returnFromBreak(campaignId, team.id).then((updated) =>
      onUpdateTeam?.(updated),
    );
  };

  const remainingStops = stops.filter(
    (s) => s.stopType === "Assigned" || s.stopType === "Unresolved",
  );
  const remainingTrees = counts.assigned + counts.unresolved;

  const releaseRemainingStops = () => {
    setConfirmingRelease(false);
    remainingStops.forEach((stop) => {
      const release = stop.stopType === "Assigned" ? unassignStop : reopenStop;
      release(campaignId, stop.id).then((updated) => onUpdateStop?.(updated));
    });
  };

  const handleClearTrailerFull = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearTrailerFull(campaignId, team.id).then((updated) =>
      onUpdateTeam?.(updated),
    );
  };

  const handleAssign = () => {
    if (blocked) {
      setConfirmingOverride(true);
    } else {
      onClick(team);
    }
  };

  const confirmOverride = () => {
    setConfirmingOverride(false);
    onClick(team);
  };

  return (
    <div
      className={
        assignMode
          ? "border border-gray-200 rounded-sm"
          : team.kind === "Trailer" && team.isTrailerFull
            ? "border border-amber-400 bg-amber-50 rounded-sm"
            : team.status !== "Active"
              ? "border border-gray-200 rounded-sm opacity-60"
              : "border border-gray-200 rounded-sm"
      }
    >
      {/* The dialog is portalled, but React events still bubble to the card. */}
      <div onClick={(e) => e.stopPropagation()}>
        <ConfirmDialog
          open={confirmingRelease}
          title="Frigiv resterende stop?"
          message={`${remainingStops.length} stop (${remainingTrees} træer) fjernes fra ${team.name} og bliver ledige igen.`}
          confirmLabel="Frigiv"
          confirmClassName="bg-orange-500 hover:bg-orange-600"
          onCancel={() => setConfirmingRelease(false)}
          onConfirm={releaseRemainingStops}
        />
        <ConfirmDialog
          open={confirmingOverride}
          title="Trailer er for stor"
          message={`${team.name} har en større trailer, end mindst ét af de valgte stop tillader. Tildel alligevel?`}
          confirmLabel="Tildel alligevel"
          confirmClassName="bg-orange-500 hover:bg-orange-600"
          onCancel={() => setConfirmingOverride(false)}
          onConfirm={confirmOverride}
        />
      </div>
      <div className="flex items-stretch">
        {assignMode && (
          <Button
            variant={blocked ? "warning" : "success"}
            className="w-14 shrink-0 text-base rounded-l-sm rounded-r-none"
            title={
              blocked
                ? "Trailer for stor til de valgte stop - kræver bekræftelse"
                : "Tildel valgte stop til holdet"
            }
            onClick={handleAssign}
          >
            {blocked ? <ChevronDoubleRightIcon /> : <ChevronRightIcon /> }
          </Button>
        )}
        <div className="p-4 flex-1 min-w-0">
          <h2 className="text-lg font-semibold flex justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-2">
              <TeamKindIcon className="w-5 h-5 text-gray-500 shrink-0" />
              {team.name}
              {team.kind === "Trailer" && team.trailerSize && (
                <span className="text-xs font-normal text-gray-500">
                  {trailerSizeLabels[team.trailerSize]}
                </span>
              )}
              {remainingRoom !== null && !team.isTrailerFull && (
                <span
                  className={
                    isNearOrOverCapacity
                      ? "text-xs font-normal text-amber-700"
                      : "text-xs font-normal text-gray-500"
                  }
                >
                  {isNearOrOverCapacity
                    ? `Fuld (est. ${estimatedLoad}/${estimatedCapacity})`
                    : `Plads til ~${remainingRoom} flere træer`}
                </span>
              )}
              {statusBadge}
            </span>
            <span className="flex items-center gap-2">
              {remainingStops.length > 0 && (
                <Button
                  variant="secondary"
                  title="Frigiv resterende stop"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmingRelease(true);
                  }}
                >
                  <ArrowUturnLeftIcon className="w-5 h-5" />
                  Frigiv rest
                </Button>
              )}
              {team.kind === "Trailer" && team.isTrailerFull && (
                <Button
                  variant="secondary"
                  className="bg-amber-100 text-amber-800 border-amber-400 hover:bg-amber-200"
                  onClick={handleClearTrailerFull}
                >
                  Nulstil trailer fuld
                </Button>
              )}
              {team.status === "Active" ? (
                <Button variant="secondary" onClick={handleBreak}>
                  <PauseIcon className="w-5 h-5" />
                </Button>
              ) : (
                <Button variant="secondary" onClick={handleResume}>
                  <PlayIcon className="w-5 h-5" />
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(
                    "/campaigns/" + campaignId + "/teams/" + team.id + "/info",
                    "_blank",
                  );
                }}
              >
                <QrCodeIcon className="w-5 h-5" />
              </Button>
            </span>
          </h2>
          <div className="mt-2 flex items-center gap-2 cursor-pointer">
            <div className="flex-1">
              <ProgressBar
                parts={[
                  {
                    title: "Opsamlet",
                    amount: counts.collected,
                    color: "#006600",
                  },
                  {
                    title: "Fejlet",
                    amount: counts.unresolved,
                    color: "#ff0000",
                  },
                ]}
                total={counts.total - counts.delivered}
                onClick={() => setExpanded(!expanded)}
              />
            </div>
            {team.currentExtraTrees > 0 && (
              <span className="text-sm font-semibold text-amber-700">
                +{team.currentExtraTrees}
              </span>
            )}
          </div>
          {expanded && (
            <div
              className="mt-2 flex flex-col gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {stops.map((stop) => (
                <StopCard
                  key={stop.id}
                  campaignId={campaignId}
                  stop={stop}
                  assignMode={false}
                  onUpdateStop={onUpdateStop}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
