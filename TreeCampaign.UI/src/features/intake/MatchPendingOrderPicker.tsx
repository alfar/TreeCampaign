import { useState } from "react";
import { matchPendingOrder } from "../../shared/api/client";
import type { Order } from "../../shared/api/models/order";
import { StreetAddress } from "../../shared/components/StreetAddress";

interface MatchPendingOrderPickerProps {
  order: Pick<Order, "id" | "amount">;
  pendingOrders: Order[];
  campaignId: string;
  onMatched: (paymentOrderId: string) => void;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("da-DK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function searchText(o: Order): string {
  return [o.senderName, o.senderPhoneNumber, o.message, o.houseNumber]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export default function MatchPendingOrderPicker({ order, pendingOrders, campaignId, onMatched }: MatchPendingOrderPickerProps) {
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = filter.trim().toLowerCase();
  const visible = query ? pendingOrders.filter((o) => searchText(o).includes(query)) : pendingOrders;
  const selected = pendingOrders.find((o) => o.id === selectedId) ?? null;

  const handleMatch = async () => {
    if (!selected) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await matchPendingOrder(campaignId, order.id, selected.id);
      if (res.ok) {
        onMatched(order.id);
      } else {
        setError("Noget gik galt. Prøv igen.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 border-t pt-4 mt-4">
      <div>
        <h3 className="text-sm font-semibold">Match med afventende bestilling</h3>
        <p className="text-xs text-gray-500">
          Vælg den afventende bestilling, denne betaling hører til. Betalingen bruges til at markere den som betalt.
        </p>
      </div>

      <input
        type="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Søg på navn, kode, adresse…"
        className="border rounded px-3 py-2 text-sm"
      />

      <ul className="flex flex-col gap-1 max-h-64 overflow-y-auto">
        {visible.length === 0 && <li className="text-sm text-gray-500">Ingen afventende bestillinger.</li>}
        {visible.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setSelectedId(p.id === selectedId ? null : p.id)}
              className={`w-full text-left p-2 rounded border text-sm ${p.id === selectedId ? "bg-blue-50 border-blue-400" : "bg-white hover:bg-gray-50"}`}
            >
              <span className="flex justify-between gap-2">
                <span className="font-medium truncate">{p.senderName}</span>
                <span className="shrink-0">{p.amount} kr.</span>
              </span>
              <span className="flex justify-between gap-2 text-gray-600">
                <StreetAddress className="truncate" streetId={p.streetId} houseNumber={p.houseNumber} />
                <span className="shrink-0 font-mono">{p.message}</span>
              </span>
              <span className="block text-xs text-gray-400">{formatDateTime(p.orderDate)}</span>
            </button>
          </li>
        ))}
      </ul>

      {selected && selected.amount !== order.amount && (
        <p className="text-sm text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
          Beløbet afviger: betalt {order.amount} kr., bestilt {selected.amount} kr.
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="button"
        onClick={handleMatch}
        disabled={!selected || isSubmitting}
        className="self-start bg-blue-600 text-white py-2 px-5 rounded disabled:opacity-40"
      >
        {isSubmitting ? "Matcher…" : "Match betaling"}
      </button>
    </div>
  );
}
