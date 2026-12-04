/** Quick-quote handoff from the public website into the booking screen.
 * Stored in sessionStorage so it survives the sign-in redirect. */
export type QuoteTier = "suv" | "pickup" | "van" | "box";

export const QUOTE_TIERS: { id: QuoteTier; label: string; tileName: string }[] = [
  { id: "suv", label: "SUV", tileName: "SUV" },
  { id: "pickup", label: "Pickup Truck", tileName: "Pickup" },
  { id: "van", label: "Cargo Van", tileName: "Van" },
  { id: "box", label: "Box Truck", tileName: "16ft Truck" },
];

export interface QuotePrefill { pickup: string; dropoff: string; tier: QuoteTier }

const KEY = "swiftmuv_quote_prefill";

export const saveQuotePrefill = (q: QuotePrefill) => {
  try { sessionStorage.setItem(KEY, JSON.stringify(q)); } catch { /* unavailable */ }
};

export const hasQuotePrefill = () => {
  try { return !!sessionStorage.getItem(KEY); } catch { return false; }
};

export const consumeQuotePrefill = (): QuotePrefill | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const q = JSON.parse(raw);
    if (typeof q?.pickup !== "string" || typeof q?.dropoff !== "string") return null;
    const tier = QUOTE_TIERS.some((t) => t.id === q.tier) ? q.tier : "van";
    return { pickup: q.pickup.slice(0, 300), dropoff: q.dropoff.slice(0, 300), tier };
  } catch { return null; }
};

export const tileNameForTier = (tier: QuoteTier) => QUOTE_TIERS.find((t) => t.id === tier)?.tileName ?? "Van";
