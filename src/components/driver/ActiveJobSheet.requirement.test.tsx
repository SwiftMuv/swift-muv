import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Job } from "@/pages/DriverDashboard";
import { ActiveJobSheet } from "./ActiveJobSheet";

const rpc = vi.hoisted(() => vi.fn());

vi.mock("@/contexts/I18nContext", () => ({
  useI18n: () => ({ t: (key: string) => key, formatCurrency: (value: number) => `$${value}` }),
}));
vi.mock("@/hooks/useBookingLocationBroadcast", () => ({ useBookingLocationBroadcast: () => "active" }));
vi.mock("@/hooks/useVoiceGuidance", () => ({
  useVoiceGuidance: () => ({ announceDistance: vi.fn(), announceStatus: vi.fn(), supported: false, enabled: false }),
}));
vi.mock("@/components/tracking/LiveTripMap", () => ({ default: () => null }));
vi.mock("@/components/shared/JobChatSheet", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: null }) };
  return { supabase: { from: () => query, rpc } };
});

const job = (id: string): Job => ({
  id, jobId: id, bookingId: `booking-${id}`, customerName: "Customer", pickupAddress: "1 First St",
  dropoffAddress: "9 End Rd", moveSize: "Small", price: 50, status: "assigned",
});
const names: Record<string, string> = { j1: "Ana Example", j2: "Bea Example" };

beforeEach(() => {
  rpc.mockImplementation(async (_fn: string, args: { _job_id: string }) => ({
    data: [{ full_name: names[args._job_id], phone: "+14165550100" }], error: null,
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("The driver sees the customer's name once they accept the job", () => {
  it("The driver sees who booked on the job they just accepted", async () => {
    render(<ActiveJobSheet job={job("j1")} onUpdateStatus={vi.fn()} />);
    expect(await screen.findByText("Ana Example")).toBeInTheDocument();
    expect(screen.queryByText("Customer")).not.toBeInTheDocument();
  });

  it("The driver sees the next customer's name on their next job", async () => {
    const { rerender } = render(<ActiveJobSheet job={job("j1")} onUpdateStatus={vi.fn()} />);
    await screen.findByText("Ana Example");
    rerender(<ActiveJobSheet job={job("j2")} onUpdateStatus={vi.fn()} />);
    expect(screen.queryByText("Ana Example")).not.toBeInTheDocument();
    expect(await screen.findByText("Bea Example")).toBeInTheDocument();
  });

  it("The name still arrives after the driver's connection drops for a moment", async () => {
    vi.useFakeTimers();
    rpc.mockResolvedValueOnce({ data: null, error: { message: "Failed to fetch" } });
    render(<ActiveJobSheet job={job("j1")} onUpdateStatus={vi.fn()} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    expect(screen.getByText("Ana Example")).toBeInTheDocument();
  });
});

describe("The driver can call the customer once they accept the job", () => {
  it("The driver's call button dials the customer's number", async () => {
    render(<ActiveJobSheet job={job("j1")} onUpdateStatus={vi.fn()} />);
    expect(await screen.findByRole("link", { name: "drv.activeJob.callCustomer" })).toHaveAttribute("href", "tel:+14165550100");
  });
});
