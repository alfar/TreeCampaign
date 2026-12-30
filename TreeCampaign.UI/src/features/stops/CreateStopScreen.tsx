import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { createStop, getCampaignSummary, getTerritorySummary } from "../../shared/api/client";
import type { Stop, StopKind } from "../../shared/api/models/stop";
import NavigationPage from "../../shared/components/NavigationPage";
import {
  AddressPicker,
  type Address,
  type AddressPickerHandle,
} from "../../shared/components/AddressPicker";
import Button from "../../components/Button";
import { BannerBadge } from "../../shared/components/BannerBadge";

const emptyAddress: Address = {
  zipCode: "",
  street: null,
  streetName: "",
  isStreetSelected: false,
  houseNumber: "",
  isValid: null,
};

export default function CreateStopScreen() {
  const campaignId = useParams().campaignId!;
  const pickerRef = useRef<AddressPickerHandle>(null);
  const [defaultZipCode, setDefaultZipCode] = useState<string | null>(null);
  const [kind, setKind] = useState<StopKind>("Banner");
  const [address, setAddress] = useState<Address>(emptyAddress);
  const [treeCount, setTreeCount] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Stop | null>(null);

  useEffect(() => {
    getCampaignSummary(campaignId)
      .then((c) =>
        c.territoryId ? getTerritorySummary(c.territoryId) : null,
      )
      .then((t) => setDefaultZipCode(t?.defaultZipCode ?? ""))
      .catch(() => setDefaultZipCode(""));
  }, [campaignId]);

  const canSubmit =
    !!address.street &&
    !!address.houseNumber &&
    (kind === "Banner" || treeCount >= 1) &&
    !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!address.street || !address.houseNumber) return;
    setSubmitting(true);
    setError(null);
    setCreated(null);
    try {
      const stop = await createStop(
        campaignId,
        address.street.id,
        address.houseNumber,
        kind,
        kind === "Banner" ? 1 : treeCount,
      );
      setCreated(stop);
      setAddress(emptyAddress);
      pickerRef.current?.reset();
    } catch {
      setError(
        "Adressen ligger ikke i kampagnens territorie eller kunne ikke valideres.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <NavigationPage>
      <div className="max-w-xl">
        <h1 className="text-xl font-bold">Opret stop</h1>
        <p className="text-sm text-gray-600 mt-1">
          Opret et stop manuelt, fx et banner der skal hentes. Stoppet lander
          som "Ikke tildelt" i dispatch.
        </p>

        {defaultZipCode !== null && (
          <form
            onSubmit={handleSubmit}
            className="mt-4 border rounded-xl p-4 flex flex-col gap-4 bg-gray-50"
          >
            <fieldset className="flex gap-4">
              <legend className="text-sm font-medium mb-1">Type</legend>
              {(
                [
                  ["Banner", "Banner"],
                  ["Tree", "Træ"],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="kind"
                    checked={kind === value}
                    onChange={() => setKind(value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>

            <AddressPicker
              ref={pickerRef}
              defaultZipCode={defaultZipCode}
              onChange={setAddress}
            />

            {kind === "Tree" && (
              <div className="flex items-center gap-3">
                <label htmlFor="treeCount" className="text-sm">
                  Antal træer
                </label>
                <input
                  id="treeCount"
                  type="number"
                  min={1}
                  value={treeCount}
                  onChange={(e) => setTreeCount(Number(e.target.value))}
                  className="border rounded-lg px-3 py-2 w-20"
                />
              </div>
            )}
            {kind === "Banner" && (
              <p className="text-xs text-gray-500">
                Et banner fylder som ét træ på traileren, men tæller ikke med i
                træstatistikken.
              </p>
            )}

            {error && <p className="text-red-600 text-sm">{error}</p>}
            {created && (
              <p className="text-green-700 text-sm flex items-center gap-2">
                Oprettet: {created.address.displayName}
                <BannerBadge stop={created} />
              </p>
            )}

            <Button type="submit" size="lg" disabled={!canSubmit}>
              {submitting ? "Opretter..." : "Opret stop"}
            </Button>
          </form>
        )}
      </div>
    </NavigationPage>
  );
}
