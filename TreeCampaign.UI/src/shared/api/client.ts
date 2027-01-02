import type { Campaign, CampaignInput } from "./models/campagin";
import type { Neighborhood } from "./models/neighborhood";
import type { Order } from "./models/order";
import type { PaymentImportSummary } from "./models/paymentImport";
import type { StreetSectionImportSummary } from "./models/streetSectionImport";
import type { Street } from "./models/street";
import type { Stop, StopKind } from "./models/stop";
import type { Team, TeamKind, TrailerSize } from "./models/team";
import type { Territory } from "./models/territory";
import type { CurrentUser, User } from "./models/user";

export class HttpError extends Error {
  status: number;
  body: string;

  constructor(status: number, body: string) {
    super(`Request failed with status ${status}`);
    this.status = status;
    this.body = body;
  }
}

const REQUEST_TIMEOUT_MS = 15_000;

// Empty for the main app (same origin). The embeddable public intake build sets it to the API host.
let apiBaseUrl = '';

export function setApiBaseUrl(url: string) {
  apiBaseUrl = url.replace(/\/+$/, '');
}

/** Resolves an absolute-path URL (e.g. `/api/...`, `/logo.png`) against the configured API host. */
export function apiUrl(path: string): string {
  return `${apiBaseUrl}${path}`;
}

async function fetchJson<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  // A dead mobile radio can leave fetch() pending indefinitely instead of rejecting —
  // this bounds every request so a stuck one can't wedge the offline queue's drain loop.
  const res = await fetch(typeof input === 'string' ? apiUrl(input) : input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!res.ok) {
    throw new HttpError(res.status, await res.text());
  }
  return res.json();
}

export async function login(email: string, password: string): Promise<Response> {
  return fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export async function registerScoutGroup(
  name: string,
  ownerEmail: string,
  ownerDisplayName: string,
  ownerPassword: string
): Promise<Response> {
  return fetch('/api/scoutgroups', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, ownerEmail, ownerDisplayName, ownerPassword }),
  });
}

export async function logout(): Promise<Response> {
  return fetch('/api/auth/logout', { method: 'POST' });
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const res = await fetch('/api/auth/me');
  if (!res.ok) return null;
  return res.json();
}

export async function getUsers(): Promise<User[]> {
  const res = await fetch('/api/users');
  return res.json();
}

export async function createUser(
  email: string,
  displayName: string,
  password: string
): Promise<Response> {
  return fetch('/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, displayName, password }),
  });
}

export async function getOrders(campaignId: string): Promise<Order[]> {
  const res = await fetch(`/api/campaigns/${campaignId}/orders`);
  return res.json();
}

export async function createOrder(
  campaignId: string,
  data: { orderDate: string; senderName: string; senderPhoneNumber?: string; amount: number; message: string }
): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function importPayments(campaignId: string, file: File): Promise<PaymentImportSummary> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`/api/campaigns/${campaignId}/orders/import`, {
    method: 'POST',
    body: formData,
  });
  return res.json();
}

export async function washOrder(
  campaignId: string,
  orderId: string,
  data: { streetId: string; houseNumber: string }
): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/wash`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function transferOrder(
  campaignId: string,
  orderId: string,
  territoryId: string
): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/transfer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ territoryId }),
  });
}

export async function undoTransferOrder(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/transfer`, {
    method: 'DELETE',
  });
}

export async function settleOrder(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/settle`, {
    method: 'POST',
  });
}

export async function settleTerritoryOrders(campaignId: string, territoryId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/settle-by-territory/${territoryId}`, {
    method: 'POST',
  });
}

export async function markOrderUnwashable(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/unwashable`, {
    method: 'POST',
  });
}

export async function undoMarkOrderUnwashable(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/unwashable`, {
    method: 'DELETE',
  });
}

export async function matchPendingOrder(campaignId: string, orderId: string, pendingOrderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/match-pending`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pendingOrderId }),
  });
}

export async function deleteOrder(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/delete`, {
    method: 'POST',
  });
}

export async function undeleteOrder(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/undelete`, {
    method: 'POST',
  });
}

export async function refundOrder(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/refund`, {
    method: 'POST',
  });
}

export async function markOrderAsDonation(campaignId: string, orderId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/${orderId}/donate`, {
    method: 'POST',
  });
}

export async function revalidateCampaignOrders(campaignId: string): Promise<Response> {
  return fetch(`/api/campaigns/${campaignId}/orders/revalidate`, {
    method: 'POST',
  });
}

export async function getStreetsByZipCode(zipCode: string): Promise<Street[]> {
  const res = await fetch(apiUrl(`/api/streets/${zipCode}`));
  return res.json();
}

export async function getStreetsByIds(ids: string[]): Promise<Street[]> {
  const query = ids.map((id) => `ids=${encodeURIComponent(id)}`).join('&');
  return fetchJson<Street[]>(`/api/streets?${query}`);
}

export async function createStreet(name: string, zipCode: string): Promise<Street> {
  const res = await fetch('/api/streets/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, zipCode }),
  });
  return res.json();
}

export async function getCampaigns() : Promise<Campaign[]> {
    const res = await fetch('/api/campaigns');
    return res.json();
}

export async function getCampaign(campaignId: string): Promise<Campaign> {
  const res = await fetch(`/api/campaigns/${campaignId}`);
  return res.json();
}

export interface CampaignSummary {
  id: string;
  territoryId: string | null;
  pricePerTree?: number | null;
  lastOrderDateTime?: string | null;
  // Decided by the server clock; undefined (older API) is treated as open.
  isIntakeOpen?: boolean;
}

export interface ResolvedStreetSectionAddress {
  territoryId: string;
  streetId: string;
  streetSectionId: string;
  neighborhoodId: string;
  houseNumber: string;
}

export interface PendingOrderResult {
  id: string;
  paymentCode: string;
  amount: number;
  orderDate: string;
}

// Unauthenticated: used by the team detail route, which scouts in the field can open without logging in.
export async function getCampaignSummary(campaignId: string): Promise<CampaignSummary> {
  return fetchJson(`/api/campaigns/${campaignId}/summary`);
}

export interface CampaignProgress {
  unassigned: number;
  assigned: number;
  unresolved: number;
  collected: number;
  extra: number;
  total: number;
}

// Unauthenticated: aggregate tree counts only, used by the team info tab.
export async function getCampaignProgress(campaignId: string): Promise<CampaignProgress> {
  return fetchJson(`/api/campaigns/${campaignId}/progress`);
}

export async function getTerritoryStreets(territoryId: string): Promise<Street[]> {
  return fetchJson<Street[]>(`/api/territories/${territoryId}/streets`);
}

export async function resolveStreetSectionForAddress(
  territoryId: string,
  streetId: string,
  houseNumber: string,
): Promise<ResolvedStreetSectionAddress> {
  const encodedHouseNumber = encodeURIComponent(houseNumber.trim());
  return fetchJson<ResolvedStreetSectionAddress>(
    `/api/territories/${territoryId}/street-sections/resolve?streetId=${streetId}&houseNumber=${encodedHouseNumber}`,
  );
}

export async function createPendingOrder(
  campaignId: string,
  data: {
    senderName: string;
    senderPhoneNumber?: string | null;
    amount: number;
    streetId: string;
    streetSectionId: string;
    neighborhoodId: string;
    houseNumber: string;
    email?: string | null;
    emailConsent?: boolean;
  },
): Promise<PendingOrderResult> {
  return fetchJson<PendingOrderResult>(`/api/campaigns/${campaignId}/orders/pending`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

function campaignBody(data: CampaignInput) {
  return JSON.stringify({
    season: data.year,
    territoryId: data.territoryId ?? null,
    collectionDate: data.collectionDate || null,
    pricePerTree: data.pricePerTree ?? null,
    title: data.title?.trim() || null,
    lastOrderDateTime: data.lastOrderDateTime || null,
  });
}

export async function createCampaign(data: CampaignInput): Promise<Campaign> {
  const res = await fetch('/api/campaigns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: campaignBody(data),
  });
  return res.json();
}

export async function updateCampaign(campaignId: string, data: CampaignInput): Promise<Campaign> {
  const res = await fetch(`/api/campaigns/${campaignId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: campaignBody(data),
  });
  return res.json();
}

export async function getTerritories(): Promise<Territory[]> {
  const res = await fetch('/api/Territories');
  return res.json();
}

export async function getTerritory(territoryId: string): Promise<Territory> {
  const res = await fetch(`/api/territories/${territoryId}`);
  return res.json();
}

export async function createTerritory(name: string, defaultZipCode: string): Promise<Territory> {
  const res = await fetch('/api/Territories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, defaultZipCode }),
  });
  return res.json();
}

export async function importStreetSections(territoryId: string, file: File): Promise<StreetSectionImportSummary> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`/api/Territories/${territoryId}/import-street-sections`, {
    method: 'POST',
    body: formData,
  });
  return res.json();
}

export async function exportStreetSections(territoryId: string): Promise<{ blob: Blob; fileName: string }> {
  const res = await fetch(`/api/Territories/${territoryId}/export-street-sections`);
  if (!res.ok) throw new Error(`Export failed: ${res.status}`);
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const fileName = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? 'vejstykker.csv';
  return { blob: await res.blob(), fileName };
}

export async function getNeighborhoods(territoryId: string): Promise<Neighborhood[]> {
  const res = await fetch(`/api/Territories/${territoryId}/neighborhoods`);
  return res.json();
}

export async function createNeighborhood(territoryId: string, name: string): Promise<Neighborhood> {
  const res = await fetch(`/api/Territories/${territoryId}/neighborhoods`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  return res.json();
}

export async function createStreetSection(
  territoryId: string,
  neighborhoodId: string,
  streetId: string,
  sortOrder: number = 0,
  evenFromHouseNumber: string | null = null,
  evenToHouseNumber: string | null = null,
  oddFromHouseNumber: string | null = null,
  oddToHouseNumber: string | null = null,
  direction: number = 0,
  maxTrailerSize: TrailerSize = 'Boogie',
): Promise<Response> {
  return fetch(`/api/Territories/${territoryId}/neighborhoods/${neighborhoodId}/street-sections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      streetId,
      sortOrder,
      evenFromHouseNumber,
      evenToHouseNumber,
      oddFromHouseNumber,
      oddToHouseNumber,
      direction,
      maxTrailerSize,
    }),
  });
}

export async function updateStreetSection(
  territoryId: string,
  neighborhoodId: string,
  streetSectionId: string,
  sortOrder: number = 0,
  evenFromHouseNumber: string | null = null,
  evenToHouseNumber: string | null = null,
  oddFromHouseNumber: string | null = null,
  oddToHouseNumber: string | null = null,
  direction: number = 0,
  maxTrailerSize: TrailerSize = 'Boogie',
): Promise<Response> {
  return fetch(`/api/Territories/${territoryId}/neighborhoods/${neighborhoodId}/street-sections/${streetSectionId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sortOrder,
      evenFromHouseNumber,
      evenToHouseNumber,
      oddFromHouseNumber,
      oddToHouseNumber,
      direction,
      maxTrailerSize,
    }),
  });
}

export async function deleteStreetSection(
  territoryId: string,
  neighborhoodId: string,
  streetSectionId: string,
): Promise<Response> {
  return fetch(`/api/Territories/${territoryId}/neighborhoods/${neighborhoodId}/street-sections/${streetSectionId}`, {
    method: 'DELETE',
  });
}

export async function getStops(campaignId: string) : Promise<Stop[]> {
  const res = await fetch(`/api/${campaignId}/stops`);
  return res.json();
}

export async function getStopsForTeam(campaignId: string,teamId: string) : Promise<Stop[]> {
  return fetchJson<Stop[]>(`/api/${campaignId}/stops?teamId=${teamId}`);
}

export async function getTeams(campaignId: string) : Promise<Team[]> {
  const res = await fetch(`/api/${campaignId}/teams`);
  return res.json();
}

export async function getTeam(campaignId: string, teamId: string) : Promise<Team> {
  return fetchJson<Team>(`/api/${campaignId}/teams/${teamId}`);
}

export async function createTeam(campaignId: string, name: string, kind: TeamKind, trailerSize?: TrailerSize): Promise<Team> {
  const res = await fetch(`/api/${campaignId}/teams`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, kind, trailerSize }),
  });
  return res.json();
}

export async function updateTeam(campaignId: string, teamId: string, name: string, trailerSize?: TrailerSize): Promise<Team> {
  return fetchJson<Team>(`/api/${campaignId}/teams/${teamId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, trailerSize }),
  });
}

export async function assignStopToTeam(campaignId: string, stopId: string, teamId: string) : Promise<Stop> {
  return await fetch(`/api/${campaignId}/stops/${stopId}/assign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ teamId })
  }).then(res => res.json());
}

export async function unassignStop(campaignId: string, stopId: string) : Promise<Stop> {
  return await fetch(`/api/${campaignId}/stops/${stopId}/unassign`, {
    method: 'POST'
  }).then(res => res.json());
}

export async function collectStop(campaignId: string, stopId: string) : Promise<Stop> {
  return fetchJson<Stop>(`/api/${campaignId}/stops/${stopId}/collect`, {
    method: 'POST'
  });
}

export async function correctStop(campaignId: string, stopId: string) : Promise<Stop> {
  return fetchJson<Stop>(`/api/${campaignId}/stops/${stopId}/correct`, {
    method: 'POST'
  });
}

export async function retryStop(campaignId: string, stopId: string) : Promise<Stop> {
  return fetchJson<Stop>(`/api/${campaignId}/stops/${stopId}/retry`, {
    method: 'POST'
  });
}

export async function markStopUnresolved(campaignId: string, stopId: string, reason: string = 'Ikke fundet') : Promise<Stop> {
  return fetchJson<Stop>(`/api/${campaignId}/stops/${stopId}/unresolved`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reason })
  });
}

export async function reopenStop(campaignId: string, stopId: string) : Promise<Stop> {
  return await fetch(`/api/${campaignId}/stops/${stopId}/reopen`, {
    method: 'POST'
  }).then(res => res.json());
}

export async function abandonStop(campaignId: string, stopId: string) : Promise<Stop> {
  return fetchJson<Stop>(`/api/${campaignId}/stops/${stopId}/abandon`, {
    method: 'POST'
  });
}

export async function deliverLoad(campaignId: string, teamId: string): Promise<{ deliveredCount: number }> {
  return fetchJson(`/api/${campaignId}/teams/${teamId}/deliver-load`, { method: 'POST' });
}

export async function sendTeamOnBreak(campaignId: string, teamId: string): Promise<Team> {
  const res = await fetch(`/api/${campaignId}/teams/${teamId}/break`, { method: 'POST' });
  return res.json();
}

export async function returnFromBreak(campaignId: string, teamId: string): Promise<Team> {
  const res = await fetch(`/api/${campaignId}/teams/${teamId}/break`, { method: 'DELETE' });
  return res.json();
}

export async function reportTrailerFull(campaignId: string, teamId: string): Promise<Team> {
  return fetchJson(`/api/${campaignId}/teams/${teamId}/trailer-full`, { method: 'POST' });
}

export async function clearTrailerFull(campaignId: string, teamId: string): Promise<Team> {
  const res = await fetch(`/api/${campaignId}/teams/${teamId}/trailer-full`, { method: 'DELETE' });
  return res.json();
}

export async function adjustExtraTrees(campaignId: string, teamId: string, delta: number): Promise<Team> {
  return fetchJson<Team>(`/api/${campaignId}/teams/${teamId}/extra-trees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delta }),
  });
}

export async function addTeamMember(
  campaignId: string,
  teamId: string,
  name: string,
  phoneNumber?: string,
  scoutRelativeName?: string,
): Promise<Team> {
  return fetchJson<Team>(`/api/${campaignId}/teams/${teamId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, scoutRelativeName, phoneNumber }),
  });
}

export async function removeTeamMember(
  campaignId: string,
  teamId: string,
  memberId: string,
): Promise<Team> {
  return fetchJson<Team>(`/api/${campaignId}/teams/${teamId}/members/${memberId}`, {
    method: 'DELETE',
  });
}

export async function requestPickup(
  campaignId: string,
  teamId: string,
  streetId: string,
  houseNumber: string,
  treeCount: number,
): Promise<{ stop: Stop; team: Team }> {
  return fetchJson(`/api/${campaignId}/teams/${teamId}/pickup-request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ streetId, houseNumber, treeCount }),
  });
}

export interface TerritorySummary {
  id: string;
  defaultZipCode: string | null;
}

// Unauthenticated: used by the team detail route, which scouts in the field can open without logging in.
export async function getTerritorySummary(territoryId: string): Promise<TerritorySummary> {
  return fetchJson(`/api/territories/${territoryId}/summary`);
}

export async function createStop(
  campaignId: string,
  streetId: string,
  houseNumber: string,
  kind: StopKind,
  amount: number,
): Promise<Stop> {
  return fetchJson<Stop>(`/api/${campaignId}/stops`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ streetId, houseNumber, kind, amount }),
  });
}
