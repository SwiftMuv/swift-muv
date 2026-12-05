import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import BookingConfirmation from "./BookingConfirmation";

vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "customer-test" };
  return { useAuth: () => ({ user }) };
});
vi.mock("@/contexts/I18nContext", () => ({ useI18n: () => ({ t: (key: string) => key, formatCurrency: (value: number) => `$${value}` }) }));
vi.mock("@/hooks/useDriverStatusUpdates", () => ({ useDriverStatusUpdates: () => ({ currentStatus: "assigned", statusHistory: [], latestUpdate: null }) }));
vi.mock("@/components/tracking/DriverTrackingMap", () => ({ default: () => <div>Live trip map</div> }));
vi.mock("@/components/tracking/StatusTimeline", () => ({ StatusTimeline: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const query = {
        select: () => query, eq: () => query, in: () => query, order: () => query,
        limit: async () => ({ data: [{ id: "trip-test", pickup_lat: 45.5, pickup_lng: -73.6, dropoff_lat: 45.6, dropoff_lng: -73.5, total_price: 50 }] }),
        maybeSingle: async () => ({ data: null }),
      };
      return query;
    },
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: vi.fn(),
  },
}));

afterEach(cleanup);

function openTrip() {
  render(<MemoryRouter initialEntries={["/tracking"]}><Routes>
    <Route path="/tracking" element={<BookingConfirmation />} />
    <Route path="/dashboard" element={<div>Customer bookings</div>} />
    <Route path="/" element={<div>Marketing homepage</div>} />
  </Routes></MemoryRouter>);
}

describe("Tracking return navigation", () => {
  it("A customer closing an active trip returns to the customer dashboard", async () => {
    openTrip();
    await screen.findByText("Live trip map");
    fireEvent.click(screen.getAllByRole("button")[0]);
    await waitFor(() => expect(screen.getByText("Customer bookings")).toBeInTheDocument());
  });

  it("A customer using the bottom trip button returns to the customer dashboard", async () => {
    openTrip();
    await screen.findByText("Live trip map");
    fireEvent.click(screen.getByRole("button", { name: "bk.confirmation.cancelBooking" }));
    await waitFor(() => expect(screen.getByText("Customer bookings")).toBeInTheDocument());
  });
});