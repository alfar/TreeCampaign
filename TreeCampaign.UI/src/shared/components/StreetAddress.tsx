import { useEffect, useState } from "react";
import { getStreetsByIds } from "../api/client";
import type { Street } from "../api/models/street";

const MAX_IDS_PER_REQUEST = 100;

// Module-level cache + batching queue: every <StreetAddress> rendered in the same tick
// registers its street id here, and one request resolves all the unknown ones together.
const cache = new Map<string, Promise<Street | null>>();
const queue = new Map<string, (street: Street | null) => void>();
let flushScheduled = false;

async function flush() {
  flushScheduled = false;
  const batch = new Map(queue);
  queue.clear();

  const ids = [...batch.keys()];
  for (let i = 0; i < ids.length; i += MAX_IDS_PER_REQUEST) {
    const chunk = ids.slice(i, i + MAX_IDS_PER_REQUEST);
    try {
      const streets = await getStreetsByIds(chunk);
      const byId = new Map(streets.map((s) => [s.id.toLowerCase(), s]));
      for (const id of chunk) {
        const street = byId.get(id.toLowerCase()) ?? null;
        if (!street) cache.delete(id); // unknown id: don't cache the miss forever
        batch.get(id)!(street);
      }
    } catch {
      for (const id of chunk) {
        cache.delete(id); // let a later render retry
        batch.get(id)!(null);
      }
    }
  }
}

function loadStreet(id: string): Promise<Street | null> {
  let promise = cache.get(id);
  if (!promise) {
    promise = new Promise<Street | null>((resolve) => queue.set(id, resolve));
    cache.set(id, promise);
    if (!flushScheduled) {
      flushScheduled = true;
      setTimeout(flush, 0);
    }
  }
  return promise;
}

export function useStreet(streetId: string | undefined): Street | null {
  const [resolved, setResolved] = useState<{ id: string; street: Street | null } | null>(null);

  useEffect(() => {
    if (!streetId) return;
    let cancelled = false;
    loadStreet(streetId).then((street) => {
      if (!cancelled) setResolved({ id: streetId, street });
    });
    return () => {
      cancelled = true;
    };
  }, [streetId]);

  return streetId && resolved?.id === streetId ? resolved.street : null;
}

interface StreetAddressProps {
  streetId?: string;
  houseNumber?: string;
  /** Overrides the zip code from the street record, e.g. when the caller already knows it. */
  zipCode?: string;
  className?: string;
}

/** "Street 12, 8600" — street name (and zip) resolved from the street id, batched across the page. */
export function StreetAddress({ streetId, houseNumber, zipCode, className }: StreetAddressProps) {
  const street = useStreet(streetId);

  if (!streetId) return <span className={className}>—</span>;

  const zip = zipCode ?? street?.zipCode;
  const line = street ? `${street.name} ${houseNumber ?? ""}`.trim() : "…";

  return <span className={className}>{zip && street ? `${line}, ${zip}` : line}</span>;
}
