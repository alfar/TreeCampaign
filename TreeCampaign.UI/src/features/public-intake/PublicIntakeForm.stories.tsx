import type { Meta, StoryObj } from "@storybook/react-vite";
import { http, HttpResponse, delay } from "msw";
import { expect, userEvent, waitFor, within } from "storybook/test";

import PublicIntakeForm from "./PublicIntakeForm";
import type { Street } from "../../shared/api/models/street";
import type {
  CampaignSummary,
  PendingOrderResult,
  ResolvedStreetSectionAddress,
} from "../../shared/api/client";

const campaignId = "11111111-1111-1111-1111-111111111111";
const territoryId = "22222222-2222-2222-2222-222222222222";

const streets: Street[] = [
  { id: "aaaaaaaa-0000-0000-0000-000000000001", name: "Vestergade", zipCode: "8600" },
  { id: "aaaaaaaa-0000-0000-0000-000000000002", name: "Østergade", zipCode: "8600" },
  { id: "aaaaaaaa-0000-0000-0000-000000000003", name: "Godthåbsvej", zipCode: "8600" },
];

const MAX_HOUSE_NUMBER = 50;

function randomPaymentCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

/**
 * Mocks the whole public flow. Try:
 *  - type a street name for suggestions; "Ørnevej" is suggested but outside the territory
 *  - house numbers 1–50 are valid; anything higher is "outside the area"
 *  - the order is created after a short delay and returns a payment code
 */
function handlers(options: { territoryId?: string | null; failOrder?: boolean; intakeClosed?: boolean } = {}) {
  const summary: CampaignSummary = {
    id: campaignId,
    territoryId: options.territoryId === undefined ? territoryId : options.territoryId,
    isIntakeOpen: !options.intakeClosed,
  };

  return [
    http.get(`/api/campaigns/${campaignId}/summary`, () => HttpResponse.json(summary)),
    http.get(`/api/territories/${territoryId}/streets`, async () => {
      await delay(300);
      return HttpResponse.json(streets);
    }),
    http.get(`/api/territories/${territoryId}/street-sections/resolve`, async ({ request }) => {
      await delay(400);
      const url = new URL(request.url);
      const streetId = url.searchParams.get("streetId") ?? "";
      const houseNumber = url.searchParams.get("houseNumber") ?? "";
      const numeric = parseInt(houseNumber, 10);

      if (!Number.isFinite(numeric) || numeric < 1 || numeric > MAX_HOUSE_NUMBER) {
        return new HttpResponse(null, { status: 404 });
      }

      const resolved: ResolvedStreetSectionAddress = {
        territoryId,
        streetId,
        streetSectionId: "bbbbbbbb-0000-0000-0000-000000000001",
        neighborhoodId: "cccccccc-0000-0000-0000-000000000001",
        houseNumber,
      };
      return HttpResponse.json(resolved);
    }),
    // AddressPicker internals
    http.get("/api/streets/:zipCode", () => HttpResponse.json(streets)),
    http.get("https://adressevaelger.dk/soeg", ({ request }) => {
      const query = (new URL(request.url).searchParams.get("vejnavn") ?? "").toLowerCase();
      const fund = [...streets, { id: "outside", name: "Ørnevej", zipCode: "8600" }]
        .filter((s) => s.name.toLowerCase().includes(query))
        .map((s) => ({ id: s.id, vejnavn: s.name, postnr: "8600", postdistrikt: "Silkeborg", antal_husnumre: MAX_HOUSE_NUMBER }));
      return HttpResponse.json({ status: "ok", beskrivelse: "", fund });
    }),
    http.get("https://adressevaelger.dk/husnumre/soeg/", ({ request }) => {
      const vejnavn = new URL(request.url).searchParams.get("vejnavn") ?? "";
      const fund = Array.from({ length: MAX_HOUSE_NUMBER }, (_, i) => ({
        id: `${vejnavn}-${i + 1}`,
        vejnavn,
        husnummer: String(i + 1),
      }));
      return HttpResponse.json({ status: "ok", beskrivelse: "", fund });
    }),
    http.post(`/api/campaigns/${campaignId}/orders/pending`, async ({ request }) => {
      await delay(600);
      if (options.failOrder) {
        return new HttpResponse(null, { status: 500 });
      }
      const body = (await request.json()) as { amount: number };
      const result: PendingOrderResult = {
        id: crypto.randomUUID(),
        paymentCode: randomPaymentCode(),
        amount: body.amount,
        orderDate: new Date().toISOString(),
      };
      return HttpResponse.json(result);
    }),
  ];
}

const meta = {
  title: "Features/PublicIntake/PublicIntakeForm",
  component: PublicIntakeForm,
  args: { campaignId },
  parameters: { layout: "padded" },
} satisfies Meta<typeof PublicIntakeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Full happy path: pick street → validate address (1–50) → set trees → create order → see payment code. */
export const FullFlow: Story = {
  parameters: { msw: { handlers: handlers() } },
};

/** Drives step 1 automatically so the story opens on step 2 (Antal). */
const goToStep2: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  // The form swaps AddressPicker out while territory/streets load, which would discard typed text.
  await waitFor(() => expect(canvas.queryByText("Henter område…")).toBeNull());
  await new Promise((resolve) => setTimeout(resolve, 100));
  await waitFor(() => expect(canvas.queryByText("Henter gader…")).toBeNull(), { timeout: 3000 });
  await userEvent.type(await canvas.findByPlaceholderText("Søg gade..."), "Vester");
  await userEvent.click(await canvas.findByText("Vestergade", {}, { timeout: 3000 }));
  await userEvent.type(canvas.getByPlaceholderText("12A"), "12");
  const check = canvas.getByRole("button", { name: "Check adresse" });
  await waitFor(() => expect(check).toBeEnabled());
  await userEvent.click(check);
  await canvas.findByText("Antal træer", { selector: "label" });
};

/** Opens directly on step 2: choose number of trees and optional contact info. */
export const Step2Quantity: Story = {
  parameters: { msw: { handlers: handlers() } },
  play: goToStep2,
};

/** Opens directly on step 3: order created, payment code and MobilePay QR shown. */
export const Step3Payment: Story = {
  parameters: { msw: { handlers: handlers() } },
  play: async (context) => {
    await goToStep2(context);
    const canvas = within(context.canvasElement);
    await userEvent.type(canvas.getByPlaceholderText("F.eks. Anna Jensen"), "Anna Jensen");
    await userEvent.type(canvas.getByPlaceholderText("12345678"), "12345678");
    await userEvent.click(canvas.getByRole("button", { name: "Flere træer" }));
    await userEvent.click(canvas.getByRole("button", { name: "Opret bestilling" }));
    await canvas.findByText("Bestillingen er oprettet");
  },
};

/** Order creation fails, to see the error state. */
export const OrderCreationFails: Story = {
  parameters: { msw: { handlers: handlers({ failOrder: true }) } },
};

/** The last-order deadline has passed: a friendly message replaces the form. */
export const IntakeClosed: Story = {
  parameters: { msw: { handlers: handlers({ intakeClosed: true }) } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText("Vi tager desværre ikke flere bestillinger");
    await expect(canvas.queryByRole("button", { name: "Check adresse" })).toBeNull();
  },
};

/** Campaign has no territory configured. */
export const NoTerritory: Story = {
  parameters: { msw: { handlers: handlers({ territoryId: null }) } },
};

/**
 * Regression: "Vestergade" exists in the territory (8600), but the customer enters another zip code.
 * The street must not match, so the order can't be placed in a different town.
 */
export const SameStreetNameWrongZip: Story = {
  parameters: { msw: { handlers: handlers() } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.queryByText("Henter område…")).toBeNull());
    await new Promise((resolve) => setTimeout(resolve, 100));
    await waitFor(() => expect(canvas.queryByText("Henter gader…")).toBeNull(), { timeout: 3000 });

    const zip = await canvas.findByDisplayValue("8600");
    await userEvent.clear(zip);
    await userEvent.type(zip, "8000");
    await userEvent.type(canvas.getByPlaceholderText("Søg gade..."), "Vester");
    await userEvent.click(await canvas.findByText("Vestergade", {}, { timeout: 3000 }));
    await userEvent.type(canvas.getByPlaceholderText("12A"), "12");

    await canvas.findByText("Vi henter desværre ikke juletræer på denne vej.");
    await expect(canvas.getByRole("button", { name: "Check adresse" })).toBeDisabled();
  },
};
