import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "./AdminDashboard";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "admin" }, signOut: vi.fn() }) }));
vi.mock("@/contexts/I18nContext", () => ({ useI18n: () => ({ t: (k: string) => k, formatCurrency: (v: number) => `$${v}` }) }));
vi.mock("@/components/admin/AdminPricingSettings", () => ({ default: () => null, AdminPricingSettings: () => null }));
const db = vi.hoisted(() => ({
  rows: {} as Record<string, unknown[]>,
  weekly: [] as { week_start: string; completed_moves: number; platform_fees: number }[],
  onInsert: null as null | ((payload: unknown) => void),
}));
const booking = (id: string, customer_id: string, pickup_address: string) => ({
  id, customer_id, pickup_address, dropoff_address: "9 End Rd", status: "pending", total_price: 50,
  move_size: "small", vehicle_category: null, created_at: "2026-01-01T09:00:00Z", updated_at: "2026-01-01T09:00:00Z",
});
beforeEach(() => {
  db.onInsert = null;
  db.weekly = [];
  db.rows = {
    bookings: [booking("b1", "c1", "1 First St"), booking("b2", "c2", "2 Second St"), booking("b3", "c3", "3 Third St")],
    customer_profiles: [
      { user_id: "c2", full_name: "Bea Example" },
      { user_id: "c1", full_name: "Ana Example" },
      { user_id: "c3", full_name: null },
    ],
  };
});
vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const query: Record<string, unknown> = {
      then: (done: (v: unknown) => void) => done({ data: db.rows[table] ?? [], error: null, count: 0 }),
    };
    for (const step of ["select", "eq", "in", "or", "order", "limit"]) query[step] = () => query;
    return query;
  };
  const channel = {
    on: (_type: string, filter: { event: string; table: string }, handler: (payload: unknown) => void) => {
      if (filter.event === "INSERT" && filter.table === "bookings") db.onInsert = handler;
      return channel;
    },
    subscribe: () => channel,
  };
  return {
    supabase: {
      from,
      rpc: async (name: string) => ({ data: name === "get_admin_weekly_move_summary" ? db.weekly : [], error: null }),
      channel: () => channel,
      removeChannel: vi.fn(),
    },
  };
});

afterEach(() => { cleanup(); vi.useRealTimers(); });

const rowFor = async (address: RegExp) => within((await screen.findByText(address)).parentElement!);

describe("The admin sees the customer's name on every booking", () => {
  it("The admin sees who booked each ride in the recent orders", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(await (await rowFor(/1 First St/)).findByText("Ana Example")).toBeInTheDocument();
    expect((await rowFor(/2 Second St/)).getByText("Bea Example")).toBeInTheDocument();
  });

  it("The admin sees who booked each ride in the full bookings list", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    fireEvent.click(screen.getAllByText("Bookings")[0]);
    await screen.findByText("All bookings");
    expect(await (await rowFor(/1 First St/)).findByText("Ana Example")).toBeInTheDocument();
    expect((await rowFor(/2 Second St/)).getByText("Bea Example")).toBeInTheDocument();
  });

  it("The admin is told when a customer has not given a name", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect((await rowFor(/3 Third St/)).getByText("Name not provided")).toBeInTheDocument();
  });
});

describe("New bookings show up on the admin page by themselves", () => {
  const customerBooks = () => {
    const created = { ...booking("b4", "c4", "4 Fourth St"), created_at: "2026-01-02T09:00:00Z" };
    db.rows.bookings = [created, ...db.rows.bookings];
    db.rows.customer_profiles = [...db.rows.customer_profiles, { user_id: "c4", full_name: "Dee Example" }];
    return created;
  };

  it("A new booking appears with the customer's name as soon as it is made, without pressing Refresh", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    await screen.findByText(/1 First St/);
    expect(screen.queryByText(/4 Fourth St/)).not.toBeInTheDocument();
    const created = customerBooks();
    act(() => db.onInsert!({ eventType: "INSERT", new: created }));
    expect(await (await rowFor(/4 Fourth St/)).findByText("Dee Example")).toBeInTheDocument();
    expect(screen.getByText(/1 First St/)).toBeInTheDocument();
  });

  it("A new booking still appears within 10 seconds when the live signal is lost", async () => {
    vi.useFakeTimers();
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(screen.getByText(/1 First St/)).toBeInTheDocument();
    customerBooks();
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.getByText(/4 Fourth St/)).toBeInTheDocument();
  });

  it("The admin keeps the list they were looking at when a new booking arrives", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    await screen.findByText(/1 First St/);
    fireEvent.click(screen.getAllByText("Pending")[0]);
    await screen.findByText("pending bookings");
    act(() => db.onInsert!({ eventType: "INSERT", new: customerBooks() }));
    expect(await screen.findByText(/4 Fourth St/)).toBeInTheDocument();
    expect(screen.getByText("pending bookings")).toBeInTheDocument();
  });
});

describe("Admins only view bookings and can't change them", () => {
  const openBookings = async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    fireEvent.click(screen.getAllByText("Bookings")[0]);
    await screen.findByText("All bookings");
  };

  it("The admin sees no button that completes or cancels a booking", async () => {
    await openBookings();
    expect(screen.queryByRole("button", { name: "Complete" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  });

  it("The admin still sees each booking's status and price", async () => {
    await openBookings();
    const row = (await screen.findByText(/1 First St/)).parentElement!.parentElement!;
    expect(within(row).getByText("pending")).toBeInTheDocument();
    expect(within(row).getByText("$50")).toBeInTheDocument();
  });
});

describe("Admins see weekly completed moves and platform fees", () => {
  it("The admin sees each week's completed move count and platform fees", async () => {
    db.weekly = [
      { week_start: "2026-01-05", completed_moves: 4, platform_fees: 80 },
      { week_start: "2025-12-29", completed_moves: 2, platform_fees: 35 },
    ];
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);

    const latest = await screen.findByRole("row", { name: /Week of Jan 5, 2026/ });
    expect(within(latest).getByText("4")).toBeInTheDocument();
    expect(within(latest).getByText("$80")).toBeInTheDocument();

    const previous = screen.getByRole("row", { name: /Week of Dec 29, 2025/ });
    expect(within(previous).getByText("2")).toBeInTheDocument();
    expect(within(previous).getByText("$35")).toBeInTheDocument();
  });

  it("The admin is told when no moves have been completed", async () => {
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    expect(await screen.findByText("No completed moves yet")).toBeInTheDocument();
  });
});
