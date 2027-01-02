import type { Neighborhood } from "../../shared/api/models/neighborhood";
import type { Stop, StopType } from "../../shared/api/models/stop";
import { trailerSizeOrder, type Team, type TrailerSize } from "../../shared/api/models/team";

function parseHouseNumber(displayName: string): number {
  const lastToken = displayName.split(",")[0].split(" ").pop() ?? "";
  return parseInt(lastToken, 10) || 0;
}

export interface NeighborhoodStopCounts {
  unassigned: number;
  pending: number;
  unresolved: number;
  collected: number;
  total: number;
}

function countStops(stops: Stop[]): NeighborhoodStopCounts {
  return stops.reduce(
    (acc, stop) => {
      acc.total += stop.amount;
      switch (stop.stopType) {
        case "Unassigned":
          acc.unassigned += stop.amount;
          break;
        case "Assigned":
          acc.pending += stop.amount;
          break;
        case "Unresolved":
        case "Abandoned":
          acc.unresolved += stop.amount;
          break;
        case "Collected":
        case "Delivered":
          acc.collected += stop.amount;
          break;
      }
      return acc;
    },
    { unassigned: 0, pending: 0, unresolved: 0, collected: 0, total: 0 },
  );
}

interface UseDispatchDerivedStateArgs {
  stops: Stop[];
  teams: Team[];
  neighborhoods: Neighborhood[];
  selectedStopIds: Set<string>;
  selectedStopTypes: Set<StopType>;
  selectedMaxTrailerSizes: Set<TrailerSize>;
  filter: string;
  /** When false and a search text is entered, type and trailer filters are ignored. */
  applyFilters: boolean;
}

export function useDispatchDerivedState({
  stops,
  teams,
  neighborhoods,
  selectedStopIds,
  selectedStopTypes,
  selectedMaxTrailerSizes,
  filter,
  applyFilters,
}: UseDispatchDerivedStateArgs) {
  const streetSections = neighborhoods.flatMap((n) => n.streetSections);
  const sectionById = new Map(streetSections.map((s) => [s.id, s]));

  const matchesMaxTrailerSize = (stop: Stop) => {
    const size = sectionById.get(stop.address.streetSectionId)?.maxTrailerSize;
    return size === undefined || selectedMaxTrailerSizes.has(size);
  };

  const searchesAllStops = filter.length > 0 && !applyFilters;

  const matchesSearch = (s: Stop) =>
    s.address.displayName
      .toLocaleLowerCase()
      .startsWith(filter.toLocaleLowerCase());

  const filteredStops = stops.filter(
    (s) =>
      matchesSearch(s) &&
      (searchesAllStops ||
        (selectedStopTypes.has(s.stopType as StopType) &&
          matchesMaxTrailerSize(s))),
  );

  const compareStops = (a: Stop, b: Stop) => {
    const sA = sectionById.get(a.address.streetSectionId);
    const sB = sectionById.get(b.address.streetSectionId);
    if (!sA && !sB) return 0;
    if (!sA) return 1;
    if (!sB) return -1;
    if (sA.sortOrder !== sB.sortOrder) return sA.sortOrder - sB.sortOrder;
    const hA = parseHouseNumber(a.address.displayName);
    const hB = parseHouseNumber(b.address.displayName);
    return sA.direction === 0 ? hA - hB : hB - hA;
  };

  const sortedStops = filteredStops.toSorted(compareStops);
  const allSortedStops = stops.toSorted(compareStops);

  const stopsByNeighborhood = neighborhoods
    .toSorted((a, b) =>
      a.streetSections[0].sortOrder < b.streetSections[0].sortOrder ? -1 : 1,
    )
    .map((n) => ({
      neighborhood: n,
      stops: sortedStops.filter(
        (stop) =>
          sectionById.get(stop.address.streetSectionId)?.neighborhoodId ===
          n.id,
      ),
      counts: countStops(
        stops.filter(
          (stop) =>
            sectionById.get(stop.address.streetSectionId)?.neighborhoodId ===
            n.id,
        ),
      ),
    }))
    .filter((group) => group.stops.length > 0);

  const ungroupedStops = sortedStops.filter(
    (stop) => !sectionById.has(stop.address.streetSectionId),
  );

  const maxTrailerSizeForSelection = Array.from(selectedStopIds)
    .map((stopId) => stops.find((s) => s.id === stopId))
    .map((stop) =>
      stop
        ? sectionById.get(stop.address.streetSectionId)?.maxTrailerSize
        : undefined,
    )
    .filter((size): size is TrailerSize => size !== undefined)
    .reduce<TrailerSize | undefined>(
      (smallest, size) =>
        smallest === undefined ||
        trailerSizeOrder[size] < trailerSizeOrder[smallest]
          ? size
          : smallest,
      undefined,
    );

  const teamExceedsSelection = (team: Team) =>
    team.kind === "Trailer" &&
    !!team.trailerSize &&
    !!maxTrailerSizeForSelection &&
    trailerSizeOrder[team.trailerSize] >
      trailerSizeOrder[maxTrailerSizeForSelection];

  const teamRank = (team: Team) => {
    if (team.kind === "Trailer" && team.isTrailerFull) return 0;
    if (team.kind === "Walking") return 3;
    if (team.status === "OnBreak") return 4;
    const hasAssignedStops = stops.some(
      (s) => s.assignedTeamId === team.id && s.stopType === "Assigned",
    );
    return hasAssignedStops ? 2 : 1;
  };

  const sortedTeams = teams.toSorted((a, b) => teamRank(a) - teamRank(b));
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const getTeamName = (teamId: string | undefined) =>
    teamId ? teamsById.get(teamId)?.name ?? "Ukendt hold" : undefined;

  return {
    sortedStops,
    searchesAllStops,
    allSortedStops,
    stopsByNeighborhood,
    ungroupedStops,
    teamExceedsSelection,
    sortedTeams,
    getTeamName,
  };
}
