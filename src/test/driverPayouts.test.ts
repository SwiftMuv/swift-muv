// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  releaseJobEarnings, sendDriverTransfers, setupState, splitCaptured, syncPayouts, withdraw,
} from "../../supabase/functions/_shared/driverPayouts";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
let rpc: ReturnType<typeof vi.fn>;

// Just enough of the database client for the payout code.
const from = (name: string) => {
  let rows = (tables[name] ??= []);
  let patch: Row | null = null;
  const run = () => {
    if (patch) rows.forEach((r) => Object.assign(r, patch));
    return { data: rows.map((r) => ({ ...r })), error: null };
  };
  const q = {
    select: () => q, order: () => q, gte: () => q,
    eq: (k: string, v: unknown) => { rows = rows.filter((r) => r[k] === v); return q; },
    is: (k: string, v: unknown) => { rows = rows.filter((r) => (r[k] ?? null) === v); return q; },
    in: (k: string, v: unknown[]) => { rows = rows.filter((r) => v.includes(r[k])); return q; },
    update: (p: Row) => { patch = p; return q; },
    insert: async (r: Row) => { tables[name]!.push(r); return { error: null }; },
    maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
    then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
  };
  return q;
};
const admin = { from, rpc: (...a: unknown[]) => rpc(...a) };

beforeEach(() => {
  tables = {
    app_config: [{ key: "platform_commission_rate", value: 0.2 }],
    jobs: [{ id: "job1", driver_id: "d1", status: "completed", earnings_status: "pending", bookings: { customer_id: "c1", stripe_payment_intent_id: "pi_1" } }],
    driver_earning_entries: [], driver_payouts: [], notifications: [],
  };
  rpc = vi.fn(async () => ({ data: true, error: null }));
});

const intent = (over: Row = {}) => ({
  id: "pi_1", status: "requires_capture", amount_received: 0, metadata: { customer_id: "c1" }, latest_charge: { id: "ch_1", amount_refunded: 0 }, ...over,
});

describe("Splitting a payment", () => {
  it("SwiftMuv keeps 20% and the driver gets the rest, with no cent lost", () => {
    expect(splitCaptured(200, 0.2)).toEqual({ platformFeeCents: 40, driverCents: 160 });
    expect(splitCaptured(3333, 0.2)).toEqual({ platformFeeCents: 667, driverCents: 2666 });
  });

  it("the driver's share comes from what the customer actually paid", async () => {
    const stripe = { paymentIntents: {
      retrieve: vi.fn(async () => intent()),
      capture: vi.fn(async () => intent({ status: "succeeded", amount_received: 10000 })),
    } };
    await releaseJobEarnings(stripe, admin, "job1");
    expect(rpc).toHaveBeenCalledWith("record_driver_earning", expect.objectContaining({ _amount: 80, _platform_fee: 20, _payment_intent_id: "pi_1", _charge_id: "ch_1" }));
  });

  it("nothing is recorded when the payment was not collected or belongs to someone else", async () => {
    const stripe = (pi: Row) => ({ paymentIntents: { retrieve: async () => pi, capture: async () => pi } });
    await expect(releaseJobEarnings(stripe(intent({ status: "canceled" })), admin, "job1")).rejects.toThrow("not collected");
    await expect(releaseJobEarnings(stripe(intent({ metadata: { customer_id: "c2" } })), admin, "job1")).rejects.toThrow("does not belong");
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("Moving the share to the driver's Stripe account", () => {
  beforeEach(() => {
    tables.driver_earning_entries = [{ id: "e1", driver_id: "d1", job_id: "job1", kind: "job", amount: "80.00", stripe_payment_intent_id: "pi_1", stripe_charge_id: "ch_1", stripe_transfer_id: null }];
  });

  it("sends only the driver's share, tied to the customer's charge, and never twice", async () => {
    const create = vi.fn(async (_params: Row, _options: Row) => ({ id: "tr_1" }));
    const stripe = { transfers: { list: async () => ({ data: [] }), create } };
    await sendDriverTransfers(stripe, admin, "d1", "acct_1");
    await sendDriverTransfers(stripe, admin, "d1", "acct_1");
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]![0]).toMatchObject({ amount: 8000, currency: "cad", destination: "acct_1", source_transaction: "ch_1" });
  });

  it("adopts a transfer that Stripe made but the app never saved", async () => {
    const create = vi.fn();
    await sendDriverTransfers({ transfers: { list: async () => ({ data: [{ id: "tr_old" }] }), create } }, admin, "d1", "acct_1");
    expect(create).not.toHaveBeenCalled();
    expect(tables.driver_earning_entries![0]!.stripe_transfer_id).toBe("tr_old");
  });
});

describe("Withdrawing", () => {
  const stripeWith = (create: () => Promise<unknown>, available = 8000) => ({
    balance: { retrieve: async () => ({ available: [{ currency: "cad", amount: available }] }) },
    payouts: { create: vi.fn(create) },
  });
  beforeEach(() => {
    rpc = vi.fn(async (_name: string, a: { _amount: number }) => {
      tables.driver_payouts!.push({ id: "p1", driver_id: "d1", amount: a._amount, status: "pending", created_at: new Date().toISOString() });
      return { data: "p1", error: null };
    });
  });

  it("pays the driver's bank from the driver's own Stripe account", async () => {
    const stripe = stripeWith(async () => ({ id: "po_1", status: "pending" }));
    expect(await withdraw(stripe, admin, "d1", "acct_1", 8000)).toEqual({ ok: true, payoutId: "p1", status: "processing" });
    expect(stripe.payouts.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 8000, currency: "cad" }), expect.objectContaining({ stripeAccount: "acct_1" }));
    expect(tables.driver_payouts![0]).toMatchObject({ status: "processing", stripe_payout_id: "po_1" });
  });

  it("money still clearing at Stripe cannot be withdrawn yet", async () => {
    const stripe = stripeWith(async () => ({}), 3000);
    expect(await withdraw(stripe, admin, "d1", "acct_1", 8000)).toEqual({ ok: false, code: "not_ready", withdrawable: 30 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a refusal gives the money back; no answer keeps it reserved", async () => {
    const refused = Object.assign(new Error("No bank"), { statusCode: 400 });
    expect(await withdraw(stripeWith(async () => { throw refused; }), admin, "d1", "acct_1", 8000)).toMatchObject({ ok: false, code: "refused" });
    expect(tables.driver_payouts![0]!.status).toBe("failed");

    tables.driver_payouts = [];
    expect(await withdraw(stripeWith(async () => { throw new Error("socket hang up"); }), admin, "d1", "acct_1", 8000)).toMatchObject({ ok: true, status: "pending" });
    expect(tables.driver_payouts![0]!.status).toBe("pending");
  });

  it("a withdrawal the bank rejects is marked failed and the driver is told", async () => {
    tables.driver_payouts = [{ id: "p1", driver_id: "d1", amount: 80, status: "paid", stripe_payout_id: "po_1", created_at: new Date().toISOString(), completed_at: new Date().toISOString() }];
    const stripe = { payouts: { retrieve: async () => ({ id: "po_1", status: "failed", failure_message: "Account closed" }) } };
    await syncPayouts(stripe, admin, "d1", "acct_1");
    expect(tables.driver_payouts[0]).toMatchObject({ status: "failed", failure_reason: "Account closed" });
    expect(tables.notifications).toEqual([expect.objectContaining({ type: "payout_failed", user_id: "d1" })]);
  });
});

describe("Payout setup", () => {
  it("a driver is ready only when Stripe allows both transfers and payouts", () => {
    const active = { capabilities: { transfers: "active" }, details_submitted: true };
    expect(setupState(null)).toBe("not_started");
    expect(setupState({ details_submitted: false })).toBe("incomplete");
    expect(setupState({ ...active, payouts_enabled: false, requirements: { currently_due: ["individual.id_number"] } })).toBe("action_required");
    expect(setupState({ ...active, payouts_enabled: false })).toBe("verifying");
    expect(setupState({ ...active, payouts_enabled: true })).toBe("ready");
  });
});
