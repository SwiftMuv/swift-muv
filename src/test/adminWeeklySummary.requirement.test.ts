// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createUser, testDb } from "./db";

let db: PGlite;
let admin: string;
let driver: string;
let customer: string;

const completedJob = async (completedAt: string, platformFee: number) => {
  const { rows: bookings } = await db.query<{ id: string }>(
    `insert into public.bookings
      (customer_id, pickup_address, dropoff_address, move_size, base_price, distance_fee, service_fee,
       total_price, status, pickup_lat, pickup_lng, vehicle_category)
     values ($1, '1 Pickup St', '2 Dropoff Ave', 'small', 50, 10, 5, 100, 'completed',
       43.6532, -79.3832, 'cargo_van') returning id`,
    [customer],
  );
  await db.query(
    `insert into public.jobs
      (booking_id, driver_id, status, completed_at, platform_fee, driver_earnings)
     values ($1, $2, 'completed', $3, $4, $5)`,
    [bookings[0]!.id, driver, completedAt, platformFee, 100 - platformFee],
  );
};

const weeklyRows = (viewer: string | null) => asUser(db, viewer, (tx) =>
  tx.query<{ week_start: string; completed_moves: number; platform_fees: number }>(
    `select week_start::text, completed_moves::int, platform_fees::float
     from public.get_admin_weekly_move_summary() order by week_start desc`,
  ),
);

beforeAll(async () => {
  db = await testDb();
  admin = await createUser(db, "weekly-admin@test.dev");
  driver = await createUser(db, "weekly-driver@test.dev");
  customer = await createUser(db, "weekly-customer@test.dev");
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'admin')", [admin]);
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'driver')", [driver]);
}, 120_000);

describe("Admins see weekly completed moves and platform fees", () => {
  it("The admin gets one row per completion week with the move count and fee total", async () => {
    await completedJob("2026-01-08T12:00:00Z", 20);
    await completedJob("2026-01-05T12:00:00Z", 10);
    await completedJob("2025-12-31T12:00:00Z", 5);

    const { rows } = await weeklyRows(admin);
    expect(rows).toEqual([
      { week_start: "2026-01-05", completed_moves: 2, platform_fees: 30 },
      { week_start: "2025-12-29", completed_moves: 1, platform_fees: 5 },
    ]);
  });

  it("A driver cannot read the admin's weekly totals", async () => {
    const { rows } = await weeklyRows(driver);
    expect(rows).toEqual([]);
  });
});
