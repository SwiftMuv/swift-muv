// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createUser, testDb } from "./db";

let db: PGlite;

beforeAll(async () => {
  db = await testDb();
}, 120_000);

async function seedOffer(email: string, verificationStatus: "pending" | "approved" | "rejected") {
  const driver = await createUser(db, `${email}-${verificationStatus}@test.dev`);
  const customer = await createUser(db, `${email}-customer@test.dev`);
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'driver')", [driver]);
  await db.query(
    `insert into public.driver_profiles
      (user_id, full_name, is_online, is_verified, verification_status, vehicle_category, current_lat, current_lng)
     values ($1, 'Test Driver', true, true, $2, 'cargo_van', 43.6532, -79.3832)`,
    [driver, verificationStatus],
  );
  const { rows } = await db.query<{ id: string }>(
    `insert into public.bookings
      (customer_id, pickup_address, dropoff_address, move_size, base_price, distance_fee, service_fee,
       total_price, status, pickup_lat, pickup_lng, vehicle_category)
     values ($1, '1 Pickup St', '2 Dropoff Ave', 'small', 50, 10, 5, 65, 'pending',
       43.6532, -79.3832, 'cargo_van') returning id`,
    [customer],
  );
  return { driver, bookingId: rows[0]!.id };
}

describe("Unapproved drivers must not see or receive job offers", () => {
  it("A pending driver cannot see a nearby job offer even if the legacy verified flag is true", async () => {
    const { driver, bookingId } = await seedOffer("pending-visibility", "pending");
    const { rows } = await asUser(db, driver, (tx) =>
      tx.query("select id from public.bookings where id = $1", [bookingId]),
    );
    expect(rows).toEqual([]);
  });

  it("A pending driver does not receive a new-job notification", async () => {
    const { driver } = await seedOffer("pending-notification", "pending");
    const { rows } = await db.query(
      "select id from public.notifications where user_id = $1 and type = 'new_job'",
      [driver],
    );
    expect(rows).toEqual([]);
  });

  it("A rejected driver cannot accept a job offer", async () => {
    const { driver, bookingId } = await seedOffer("rejected-accept", "rejected");
    await expect(asUser(db, driver, (tx) =>
      tx.query(
        "insert into public.jobs (booking_id, driver_id, status) values ($1, $2, 'assigned') returning id",
        [bookingId, driver],
      ),
    )).rejects.toThrow(/row-level security/);
  });

  it("A driver whose approval is revoked can no longer see an earlier new-job notification", async () => {
    const { driver } = await seedOffer("revoked-notification", "approved");
    // Seed the revoked state as an administrator would; this test checks the driver's read access.
    await db.exec("alter table public.driver_profiles disable trigger prevent_driver_sensitive_updates_trg");
    await db.query(
      "update public.driver_profiles set verification_status = 'rejected', is_verified = false where user_id = $1",
      [driver],
    );
    await db.exec("alter table public.driver_profiles enable trigger prevent_driver_sensitive_updates_trg");
    const stored = await db.query<{ verification_status: string }>(
      "select verification_status from public.driver_profiles where user_id = $1",
      [driver],
    );
    expect(stored.rows[0]?.verification_status).toBe("rejected");
    const { rows } = await asUser(db, driver, (tx) =>
      tx.query("select id from public.notifications where user_id = $1 and type = 'new_job'", [driver]),
    );
    expect(rows).toEqual([]);
  });

  it("An approved online driver can see and receive a matching job offer", async () => {
    const { driver, bookingId } = await seedOffer("approved-access", "approved");
    const visible = await asUser(db, driver, (tx) =>
      tx.query("select id from public.bookings where id = $1", [bookingId]),
    );
    const notified = await db.query(
      "select id from public.notifications where user_id = $1 and type = 'new_job'",
      [driver],
    );
    expect(visible.rows).toHaveLength(1);
    expect(notified.rows).toHaveLength(1);
  });
});
