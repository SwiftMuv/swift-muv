// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createUser, testDb } from "./db";

let db: PGlite;
let customer: string;
let assigned: string;
let other: string;
let bookingId: string;
let jobId: string;

const driver = async (email: string) => {
  const id = await createUser(db, email);
  await db.query("insert into public.user_roles (user_id, role) values ($1, 'driver')", [id]);
  await db.query(
    `insert into public.driver_profiles
      (user_id, is_online, is_verified, verification_status, vehicle_category, current_lat, current_lng)
     values ($1, true, true, 'approved', 'cargo_van', 43.6532, -79.3832)`,
    [id],
  );
  return id;
};
const customerFor = async (viewer: string | null, id: string) =>
  (await asUser(db, viewer, (tx) =>
    tx.query<{ full_name: string | null; phone: string | null }>("select * from public.get_job_customer($1)", [id]),
  )).rows[0];
const nameFor = async (viewer: string | null, id: string) => (await customerFor(viewer, id))?.full_name;
const phoneFor = async (viewer: string | null, id: string) => (await customerFor(viewer, id))?.phone;

beforeAll(async () => {
  db = await testDb();
  customer = await createUser(db, "ana@test.dev");
  await db.query("update public.customer_profiles set full_name = 'Ana Example', phone = '+14165550100' where user_id = $1", [customer]);
  assigned = await driver("assigned@test.dev");
  other = await driver("other@test.dev");
  const booking = await db.query<{ id: string }>(
    `insert into public.bookings
      (customer_id, pickup_address, dropoff_address, move_size, base_price, distance_fee, service_fee,
       total_price, status, pickup_lat, pickup_lng, vehicle_category)
     values ($1, '1 Pickup St', '2 Dropoff Ave', 'small', 50, 10, 5, 65, 'pending',
       43.6532, -79.3832, 'cargo_van') returning id`,
    [customer],
  );
  bookingId = booking.rows[0]!.id;
}, 120_000);

describe("The driver sees the customer's name once they accept the job", () => {
  it("A driver who has only been offered the job gets no name", async () => {
    expect(await nameFor(assigned, bookingId)).toBeUndefined();
  });

  it("The driver who accepts the job gets the customer's name", async () => {
    jobId = await asUser(db, assigned, async (tx) =>
      (await tx.query<{ id: string }>(
        "insert into public.jobs (booking_id, driver_id, status) values ($1, $2, 'assigned') returning id",
        [bookingId, assigned],
      )).rows[0]!.id,
    );
    expect(await nameFor(assigned, jobId)).toBe("Ana Example");
  });

  it("Another driver can't get the name of a customer whose job they didn't accept", async () => {
    expect(await nameFor(other, jobId)).toBeUndefined();
  });

  it("A signed-out visitor can't get the customer's name", async () => {
    await expect(nameFor(null, jobId)).rejects.toThrow(/permission denied/);
  });
});

describe("The driver can call the customer once they accept the job", () => {
  it("The driver who accepted the job gets the customer's number", async () => {
    expect(await phoneFor(assigned, jobId)).toBe("+14165550100");
  });

  it("Another driver can't get the customer's number", async () => {
    expect(await phoneFor(other, jobId)).toBeUndefined();
  });

  it("The driver can no longer get the number an hour after the job is completed", async () => {
    await db.query("update public.jobs set status = 'completed', completed_at = now() - interval '59 minutes' where id = $1", [jobId]);
    expect(await phoneFor(assigned, jobId)).toBe("+14165550100");
    await db.query("update public.jobs set completed_at = now() - interval '61 minutes' where id = $1", [jobId]);
    expect(await phoneFor(assigned, jobId)).toBeNull();
  });
});
