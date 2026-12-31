// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asUser, createUser, testDb } from "./db";

let db: PGlite;
let driver: string;
let otherDriver: string;
let customer: string;

const asService = <T,>(fn: (tx: Transaction) => Promise<T>) => db.transaction(async (tx) => {
  await tx.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', true)`);
  await tx.exec("set local role service_role");
  return fn(tx);
});

const newJob = async (driverId = driver) => {
  const { rows: [b] } = await db.query<{ id: string }>(
    `insert into public.bookings (customer_id, pickup_address, dropoff_address, move_size, base_price, distance_fee,
       service_fee, total_price, status) values ($1, 'A', 'B', 'small', 50, 10, 5, 100, 'completed') returning id`, [customer]);
  const { rows: [j] } = await db.query<{ id: string }>(
    `insert into public.jobs (booking_id, driver_id, status, completed_at) values ($1, $2, 'completed', now()) returning id`,
    [b!.id, driverId]);
  return j!.id;
};

const record = (job: string, kind: string, amount: number, pi: string, fee = 0) => asService(async (tx) =>
  (await tx.query<{ r: boolean }>("select public.record_driver_earning($1,$2,$3,$4,null,$5) r", [job, kind, amount, pi, fee])).rows[0]!.r);
const markSent = (pi: string) => db.query("update public.driver_earning_entries set stripe_transfer_id = 'tr_' || $1 where stripe_payment_intent_id = $1", [pi]);
const reserve = (driverId: string, amount: number) => asService(async (tx) =>
  (await tx.query<{ id: string }>("select public.reserve_driver_payout($1,$2) id", [driverId, amount])).rows[0]!.id);

beforeAll(async () => {
  db = await testDb();
  driver = await createUser(db, "payout-driver@test.dev");
  otherDriver = await createUser(db, "payout-other@test.dev");
  customer = await createUser(db, "payout-customer@test.dev");
}, 120_000);

describe("Driver earnings and withdrawals", () => {
  it("a customer payment counts once, even when it is reported twice", async () => {
    const job = await newJob();
    expect(await record(job, "job", 80, "pi_once", 20)).toBe(true);
    expect(await record(job, "job", 80, "pi_once", 20)).toBe(false);
    expect(await record(job, "tip", 5, "pi_tip")).toBe(true);
    expect(await record(job, "tip", 5, "pi_tip")).toBe(false);
    const { rows } = await db.query("select driver_earnings::float e, platform_fee::float f, tip_amount::float t, earnings_status s from public.jobs where id = $1", [job]);
    expect(rows).toEqual([{ e: 80, f: 20, t: 5, s: "released" }]);
  });

  it("one payment cannot pay for two moves", async () => {
    await expect(record(await newJob(), "job", 80, "pi_once", 20)).rejects.toThrow("already used");
  });

  it("a driver can withdraw their share and tips but not a cent more, and gets failed withdrawals back", async () => {
    await expect(reserve(driver, 1)).rejects.toThrow("Insufficient balance"); // nothing has reached their account yet
    await markSent("pi_once");
    await markSent("pi_tip");
    const first = await reserve(driver, 60);
    await expect(reserve(driver, 25.01)).rejects.toThrow("Insufficient balance");
    await reserve(driver, 25);
    await expect(reserve(driver, 0.01)).rejects.toThrow("Insufficient balance");
    await db.query("update public.driver_payouts set status = 'failed' where id = $1", [first]);
    await expect(reserve(driver, 60)).resolves.toBeTruthy();
  });

  it("drivers see only their own earnings and cannot add earnings or reserve money themselves", async () => {
    const seen = (id: string) => asUser(db, id, async (tx) => (await tx.query("select 1 from public.driver_earning_entries")).rows.length);
    expect(await seen(driver)).toBe(2);
    expect(await seen(otherDriver)).toBe(0);
    await expect(asUser(db, driver, (tx) => tx.query(
      "insert into public.driver_earning_entries (driver_id, kind, amount, stripe_payment_intent_id) values ($1, 'tip', 999, 'pi_fake')", [driver],
    ))).rejects.toThrow("permission denied");
    await expect(asUser(db, driver, (tx) => tx.query("select public.reserve_driver_payout($1, 1)", [driver]))).rejects.toThrow("permission denied");
  });

  it("only the payment system can link a driver's Stripe account", async () => {
    await db.query("insert into public.driver_profiles (user_id, full_name) values ($1, 'D') on conflict do nothing", [driver]);
    const link = "update public.driver_profiles set stripe_connect_id = 'acct_1' where user_id = $1";
    await expect(asUser(db, driver, (tx) => tx.query(link, [driver]))).rejects.toThrow("Drivers cannot modify");
    await asService((tx) => tx.query(link, [driver]));
    const { rows } = await db.query("select stripe_connect_id a from public.driver_profiles where user_id = $1", [driver]);
    expect(rows).toEqual([{ a: "acct_1" }]);
  });
});
