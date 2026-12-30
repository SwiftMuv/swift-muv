import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "./AdminDashboard";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "admin" }, signOut: vi.fn() }) }));
vi.mock("@/contexts/I18nContext", () => ({ useI18n: () => ({ t: (k: string) => k, formatCurrency: (v: number) => `$${v}` }) }));
vi.mock("@/components/admin/AdminPricingSettings", () => ({ default: () => null, AdminPricingSettings: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const booking = (id: string, customer_id: string, pickup_address: string) => ({
    id, customer_id, pickup_address, dropoff_address: "9 End Rd", status: "pending", total_price: 50,
    move_size: "small", vehicle_category: null, created_at: "2026-01-01T09:00:00Z",
  });
  const rows: Record<string, unknown[]> = {
    bookings: [booking("b1", "c1", "1 First St"), booking("b2", "c2", "2 Second St"), booking("b3", "c3", "3 Third St")],
    customer_profiles: [
      { user_id: "c2", full_name: "Bea Example" },
      { user_id: "c1", full_name: "Ana Example" },
      { user_id: "c3", full_name: null },
    ],
  };
  const from = (table: string) => {
    const query: Record<string, unknown> = {
      then: (done: (v: unknown) => void) => done({ data: rows[table] ?? [], error: null, count: 0 }),
    };
    for (const step of ["select", "eq", "in", "or", "order", "limit"]) query[step] = () => query;
    return query;
  };
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: { from, rpc: async () => ({ data: [], error: null }), channel: () => channel, removeChannel: vi.fn() } };
});

afterEach(cleanup);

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
