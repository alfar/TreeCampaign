import { useState } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import Button from "../../components/Button";
import CreateTeamForm from "../teams/CreateTeamForm";
import type { Stop } from "../../shared/api/models/stop";
import type { Team } from "../../shared/api/models/team";
import TeamCard from "./TeamCard";

interface TeamListPanelProps {
  campaignId: string;
  sortedTeams: Team[];
  stops: Stop[];
  assignMode: boolean;
  teamExceedsSelection: (team: Team) => boolean;
  onTeamClick: (team: Team) => void;
  onUpdateStop: (stop: Stop) => void;
  onUpdateTeam: (team: Team) => void;
}

export default function TeamListPanel({
  campaignId,
  sortedTeams,
  stops,
  assignMode,
  teamExceedsSelection,
  onTeamClick,
  onUpdateStop,
  onUpdateTeam,
}: TeamListPanelProps) {
  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [teamFilter, setTeamFilter] = useState("");

  const query = teamFilter.trim().toLowerCase();
  const visibleTeams = query
    ? sortedTeams.filter(
        (team) =>
          team.name.toLowerCase().includes(query) ||
          team.members.some((m) => m.name.toLowerCase().includes(query)),
      )
    : sortedTeams;

  return (
    <div className="w-4/12 h-full overflow-y-auto flex flex-col gap-2 border border-gray-300 rounded-lg p-4">
      <div className="flex items-center justify-between h-11">
        <h2 className="text-base font-semibold">Hold</h2>
        <Button onClick={() => setShowCreateTeam((v) => !v)}>
          {showCreateTeam ? "Annuller" : "Nyt hold"}
        </Button>
      </div>
      <div className="flex border rounded-sm p-2 border-gray-200 items-center">
        <MagnifyingGlassIcon className="h-5 w-5 mr-2 shrink-0" />
        <input
          type="text"
          value={teamFilter}
          className="w-full text-gray-500 focus:outline-0"
          placeholder="Søg efter hold eller medlem"
          onChange={(e) => setTeamFilter(e.target.value)}
        />
      </div>
      {showCreateTeam && (
        <CreateTeamForm
          campaignId={campaignId}
          onCreated={() => setShowCreateTeam(false)}
          onCancel={() => setShowCreateTeam(false)}
        />
      )}
      {query && visibleTeams.length === 0 && (
        <div className="w-full bg-gray-50 rounded-sm p-4 text-center text-sm text-gray-600">
          Ingen hold fundet
        </div>
      )}
      {visibleTeams.map((team) => (
        <TeamCard
          key={team.id}
          campaignId={campaignId}
          team={team}
          stops={stops.filter(
            (stop) =>
              stop.assignedTeamId === team.id && stop.stopType !== "Delivered",
          )}
          assignMode={assignMode}
          blocked={assignMode && teamExceedsSelection(team)}
          onClick={onTeamClick}
          onUpdateStop={onUpdateStop}
          onUpdateTeam={onUpdateTeam}
        />
      ))}
    </div>
  );
}
