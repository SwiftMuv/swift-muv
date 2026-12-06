import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DriverDashboard from "./DriverDashboard";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  profile: {
    full_name: "Test Driver",
    rating: 5,
    is_verified: true,
    verification_status: "pending",
    vehicle_category: "cargo_van",
    is_online: true,
  },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "driver-1" } }) }));
vi.mock("@/contexts/I18nContext", () => ({
  useI18n: () => ({
    t: (key: string) => ({
      "driver.pendingApprovalTitle": "Account pending admin approval",
      "driver.pendingApprovalSubtitle": "You'll be able to view and accept jobs once an admin approves your account.",
      "driver.verificationRejected": "Your verification was rejected. Please contact support.",
    }[key] ?? key),
    formatCurrency: (value: number) => `$${value}`,
  }),
}));
vi.mock("@/hooks/usePushNotifications", () => ({ usePushNotifications: () => undefined }));
vi.mock("@/hooks/useDriverGeolocation", () => ({ useDriverGeolocation: () => undefined }));
vi.mock("@/components/NotificationBell", () => ({ default: () => null }));
vi.mock("@/components/TermsAgreementModal", () => ({ default: () => null }));
vi.mock("@/components/driver/DriverHeader", () => ({ DriverHeader: () => null }));
vi.mock("@/components/driver/DriverStats", () => ({ DriverStats: () => null }));
vi.mock("@/components/driver/DriverJobsTabs", () => ({ DriverJobsTabs: () => <div>Job offers</div> }));
vi.mock("@/components/driver/BottomNav", () => ({ BottomNav: () => null }));
vi.mock("@/components/driver/ActiveJobSheet", () => ({ ActiveJobSheet: () => null }));
vi.mock("@/components/driver/IncomingJobModal", () => ({ default: () => null }));
vi.mock("@/components/driver/WalletScreen", () => ({ default: () => null }));
vi.mock("@/components/driver/ProfileScreen", () => ({ default: () => null }));
vi.mock("@/components/driver/HistoryScreen", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: vi.fn(),
  },
}));

beforeEach(() => {
  mocks.profile.verification_status = "pending";
  mocks.profile.is_verified = true;
  mocks.from.mockImplementation((table: string) => {
    if (table === "driver_profiles") {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.profile }) }) }),
      };
    }
    if (table === "bookings") {
      return {
        select: () => ({ eq: () => ({ order: async () => ({ data: [], error: null }) }) }),
      };
    }
    const query = {
      eq: () => query,
      neq: () => query,
      maybeSingle: async () => ({ data: null }),
      then: (resolve: (value: { data: unknown[] }) => void) => resolve({ data: [] }),
    };
    return { select: () => query };
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Unapproved drivers must not see or receive job offers", () => {
  it("A pending driver sees the approval message and the dashboard never requests job offers", async () => {
    render(<DriverDashboard />);
    expect(await screen.findByText("Account pending admin approval")).toBeInTheDocument();
    expect(screen.queryByText("Job offers")).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.from).toHaveBeenCalledWith("driver_profiles"));
    expect(mocks.from).not.toHaveBeenCalledWith("bookings");
  });

  it("An approved driver can open the job-offers list", async () => {
    mocks.profile.verification_status = "approved";
    render(<DriverDashboard />);
    expect(await screen.findByText("Job offers")).toBeInTheDocument();
    await waitFor(() => expect(mocks.from).toHaveBeenCalledWith("bookings"));
  });
});
