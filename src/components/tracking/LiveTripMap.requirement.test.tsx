import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBookingLocationBroadcast } from "@/hooks/useBookingLocationBroadcast";
import { MemoryRouter } from "react-router-dom";
import { HostedIosMap } from "@/components/maps/HostedIosMap";
import { BrowserGoogleRouteMap, GoogleRouteMap } from "@/components/maps/GoogleRouteMap";
import { useAssignedDriver } from "@/hooks/useAssignedDriver";
import AdminDashboard from "@/pages/AdminDashboard";
import BookingConfirmation from "@/pages/BookingConfirmation";
import DriverDashboard from "@/pages/DriverDashboard";
import IdleLogout from "@/components/IdleLogout";
import LiveTripMap from "./LiveTripMap";

const mocks = vi.hoisted(() => ({
  row: { driver_lat: 45.5, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:00:00Z" },
  watchPosition: vi.fn(),
  clearWatch: vi.fn().mockResolvedValue(undefined),
  native: false,
  background: false,
  addWatcher: vi.fn(),
  removeWatcher: vi.fn().mockResolvedValue(undefined),
  nativeRequest: vi.fn().mockResolvedValue({ status: 204 }),
  signOut: vi.fn(),
  assigned: true,
  booking: {
    id: "b1", customer_id: "u1", status: "assigned", pickup_address: "1 First St", dropoff_address: "2 Second St",
    pickup_lat: 45.6, pickup_lng: -73.6, dropoff_lat: 45.7, dropoff_lng: -73.6, total_price: 50, move_size: "small",
    created_at: "2026-01-01T09:00:00Z", vehicle_category: null,
  },
  // Never updated: the profile position is what the older screens used to read.
  driver: {
    user_id: "d1", full_name: "Sam Driver", is_verified: true, verification_status: "approved", is_online: true,
    vehicle_category: null, current_lat: 45.5, current_lng: -73.6,
  },
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => (mocks.native ? "android" : "web"), isNativePlatform: () => mocks.native, isPluginAvailable: () => mocks.background },
  registerPlugin: () => ({ addWatcher: mocks.addWatcher, removeWatcher: mocks.removeWatcher }),
  CapacitorHttp: { request: mocks.nativeRequest },
}));
vi.mock("@capacitor/local-notifications", () => ({
  LocalNotifications: { checkPermissions: async () => ({ display: "granted" }) },
}));
vi.mock("@capacitor/google-maps", () => ({ GoogleMap: {}, LatLngBounds: class {} }));
vi.mock("@capacitor/geolocation", () => ({
  Geolocation: {
    checkPermissions: async () => ({ location: "granted" }),
    getCurrentPosition: () => new Promise(() => {}),
    watchPosition: mocks.watchPosition,
    clearWatch: mocks.clearWatch,
  },
}));
vi.mock("@/hooks/useGoogleMaps", () => ({ useGoogleMaps: () => ({ ready: true, error: null }) }));
vi.mock("@/components/maps/HostedIosMap", () => ({ HostedIosMap: vi.fn(() => null) }));
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "u1" };
  return { useAuth: () => ({ user, role: "driver", signOut: mocks.signOut }) };
});
vi.mock("@/contexts/I18nContext", () => {
  const t = (key: string, values?: Record<string, unknown>) => (values ? `${key} ${Object.values(values).join(" ")}` : key);
  const formatCurrency = (value: number) => `$${value}`;
  return { useI18n: () => ({ t, formatCurrency }) };
});
vi.mock("@/hooks/usePushNotifications", () => ({ usePushNotifications: () => undefined }));
vi.mock("@/hooks/useDriverGeolocation", () => ({ useDriverGeolocation: () => undefined }));
vi.mock("@/hooks/useDriverStatusUpdates", () => ({
  useDriverStatusUpdates: () => ({ currentStatus: "assigned", statusHistory: [], latestUpdate: null }),
}));
vi.mock("@/components/NotificationBell", () => ({ default: () => null }));
vi.mock("@/components/TermsAgreementModal", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  // Says it is live but never delivers a change, like a phone that just woke up.
  const channel = {
    on: () => channel,
    subscribe: (done?: (status: string) => void) => { done?.("SUBSCRIBED"); return channel; },
  };
  const rows = (table: string): Record<string, unknown>[] => {
    if (table === "bookings") return [{ ...mocks.booking, ...mocks.row }];
    if (table === "jobs") return mocks.assigned ? [{ id: "j1", driver_id: "d1", status: "assigned" }] : [];
    if (table === "driver_profiles") return [{ ...mocks.driver }];
    return [];
  };
  const from = (table: string) => {
    const query: Record<string, unknown> = {
      maybeSingle: async () => ({ data: rows(table)[0] ?? null, error: null }),
      then: (done: (value: unknown) => void) => done({ data: rows(table), error: null, count: 0 }),
    };
    for (const step of ["select", "eq", "neq", "in", "or", "order", "limit", "update"]) query[step] = () => query;
    return query;
  };
  return {
    supabase: {
      auth: { getSession: async () => ({ data: { session: { access_token: "token", expires_at: 4102444800 } } }) },
      channel: () => channel, removeChannel: vi.fn(), from, rpc: async () => ({ data: [], error: null }) },
  };
});

type Point = { lat: number; lng: number };
let markers: Array<{ position: Point; zIndex: number }>;
let map: { center: Point; zoom: number };

const pickup = { lat: 45.6, lng: -73.6 };
const car = () => markers.find((m) => m.zIndex === 5)!.position;
// In steps, because React only draws what changed when each act() ends.
const wait = async (ms: number) => {
  for (let done = 0; done < ms; done += 100) await act(async () => { await vi.advanceTimersByTimeAsync(100); });
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date", "performance", "requestAnimationFrame", "cancelAnimationFrame"] });
  vi.clearAllMocks();
  mocks.native = false;
  mocks.background = false;
  mocks.assigned = true;
  mocks.driver.current_lat = 45.5;
  mocks.row = { driver_lat: 45.5, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:00:00Z" };
  markers = [];
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const latLng = (p: Point) => ({ lat: () => p.lat, lng: () => p.lng });
  vi.stubGlobal("google", {
    maps: {
      Map: class {
        center: Point; zoom: number;
        constructor(_: unknown, o: { center: Point; zoom: number }) {
          this.center = o.center; this.zoom = o.zoom;
          map = this as never;
        }
        addListener() {}
        getCenter() { return this.center; }
        setCenter(p: Point) { this.center = p; }
        panTo(p: Point) { this.center = p; }
        getZoom() { return this.zoom; }
        setZoom(z: number) { this.zoom = z; }
        fitBounds() { this.zoom = 11; this.center = { lat: 45.55, lng: -73.6 }; }
        panToBounds() {}
        getProjection() { return undefined; }
        getBounds() {
          const half = 180 / 2 ** this.zoom;
          return {
            getNorthEast: () => latLng({ lat: this.center.lat + half, lng: this.center.lng + half }),
            getSouthWest: () => latLng({ lat: this.center.lat - half, lng: this.center.lng - half }),
            contains: () => true,
          };
        }
      },
      Marker: class {
        position: Point; zIndex: number;
        constructor(o: { position: Point; zIndex: number }) { this.position = o.position; this.zIndex = o.zIndex; markers.push(this); }
        setPosition(p: Point) { this.position = p; }
        setMap() {}
      },
      Polyline: class { setMap() {} },
      LatLngBounds: class { extend() {} },
      DirectionsService: class { route(_: unknown, answer: (r: null, status: string) => void) { answer(null, "ZERO_RESULTS"); } },
      Size: class {}, Point: class {}, LatLng: class {},
      SymbolPath: { CIRCLE: 0 }, MapTypeId: { ROADMAP: "roadmap" }, RenderingType: { RASTER: "RASTER" },
      TravelMode: { DRIVING: "DRIVING" }, DirectionsStatus: { OK: "OK" }, event: { trigger() {} },
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("The car moves on the map while the driver is driving", () => {
  it("A customer sees the car move even when live updates have gone quiet", async () => {
    render(<LiveTripMap bookingId="b1" target={pickup} />);
    await wait(100);
    expect(car()).toEqual({ lat: 45.5, lng: -73.6 });
    mocks.row = { driver_lat: 45.502, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:00:05Z" };
    await wait(9_000);
    expect(car()).toEqual({ lat: 45.502, lng: -73.6 });
  });

  it("A customer sees the map zoom to the street and keep the moving car in view", async () => {
    render(<LiveTripMap bookingId="b1" target={pickup} />);
    await wait(100);
    expect(map.zoom).toBe(11);
    mocks.row = { driver_lat: 45.52, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:01:00Z" };
    await wait(9_000);
    expect(map.zoom).toBe(16);
    expect(map.center).toEqual({ lat: 45.52, lng: -73.6 });
  });

  it("A driver sees their own car move straight from their phone's location", async () => {
    const view = render(<LiveTripMap bookingId="b1" target={pickup} ownPosition={{ lat: 45.51, lng: -73.6 }} />);
    await wait(100);
    view.rerender(<LiveTripMap bookingId="b1" target={pickup} ownPosition={{ lat: 45.512, lng: -73.6 }} />);
    await wait(3_100);
    expect(car()).toEqual({ lat: 45.512, lng: -73.6 });
  });

  it("The driver's phone asks for a new position every 3 seconds", async () => {
    mocks.native = true;
    mocks.watchPosition.mockResolvedValue("w1");
    renderHook(() => useBookingLocationBroadcast("b1", true));
    await wait(100);
    expect(mocks.watchPosition.mock.calls[0][0].interval).toBeLessThanOrEqual(3_000);
  });

  it("The driver's phone starts tracking again when its location goes silent", async () => {
    mocks.native = true;
    mocks.watchPosition.mockResolvedValueOnce("w1").mockResolvedValue("w2");
    renderHook(() => useBookingLocationBroadcast("b1", true));
    await wait(21_000);
    expect(mocks.clearWatch).toHaveBeenCalledWith({ id: "w1" });
    expect(mocks.watchPosition).toHaveBeenCalledTimes(2);
  });

  it("A customer on the tracking page sees the car move", async () => {
    render(<MemoryRouter><BookingConfirmation /></MemoryRouter>);
    await wait(200);
    mocks.row = { driver_lat: 45.502, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:00:05Z" };
    await wait(9_000);
    expect(car()).toEqual({ lat: 45.502, lng: -73.6 });
  });

  it("A customer's arrival estimate after booking drops as the car gets closer", async () => {
    const view = renderHook(() => useAssignedDriver("b1", pickup));
    await wait(200);
    const before = view.result.current.etaMinutes!;
    mocks.row = { driver_lat: 45.58, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:05:00Z" };
    await wait(6_000);
    expect(before).toBeGreaterThan(20);
    expect(view.result.current.etaMinutes).toBeLessThan(6);
  });

  it("The admin's progress meter advances as the car gets closer to the drop-off", async () => {
    mocks.row = { driver_lat: 45.6, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:00:00Z" };
    render(<MemoryRouter><AdminDashboard /></MemoryRouter>);
    await wait(200);
    expect(screen.getAllByText(/^0% ·/).length).toBeGreaterThan(0);
    mocks.row = { driver_lat: 45.65, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:05:00Z" };
    await wait(11_000);
    expect(screen.getAllByText(/^50% ·/).length).toBeGreaterThan(0);
  });

  it("A driver looking at job offers sees the distance to the pick-up change while driving", async () => {
    mocks.assigned = false;
    render(<MemoryRouter><DriverDashboard /></MemoryRouter>);
    await wait(300);
    expect(screen.getAllByText(/11\.1 km/).length).toBeGreaterThan(0);
    const countdown = () => Number(document.querySelector("p.tabular-nums")!.textContent);
    mocks.driver.current_lat = 45.58;
    await wait(16_000);
    expect(screen.queryByText(/11\.1 km/)).toBeNull();
    expect(screen.getAllByText(/2\.2 km/).length).toBeGreaterThan(0);
    expect(countdown()).toBeLessThan(17);
  });

  it("A customer's own dot on the phone booking map moves with them", async () => {
    mocks.native = true;
    mocks.watchPosition.mockResolvedValue("w1");
    const app = render(<GoogleRouteMap pickup={pickup} showUserLocation />);
    await wait(200);
    const walk = async (lat: number) => {
      await act(async () => mocks.watchPosition.mock.calls[0][1]({ coords: { latitude: lat, longitude: -73.6, accuracy: 5 } }));
      return vi.mocked(HostedIosMap).mock.lastCall![0].state;
    };
    const first = await walk(45.6);
    const second = await walk(45.602);
    app.unmount();
    const hosted = render(<BrowserGoogleRouteMap {...first} />);
    hosted.rerender(<BrowserGoogleRouteMap {...second} />);
    await wait(3_100);
    expect(markers.find((m) => m.zIndex === 8)!.position).toEqual({ lat: 45.602, lng: -73.6 });
  });

  describe("while the driver has Google Maps open", () => {
    const behind = (hidden: boolean) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    beforeEach(() => {
      mocks.native = true;
      mocks.background = true;
      mocks.addWatcher.mockResolvedValue("bg1");
    });
    afterEach(() => behind(false));

    it("The driver's phone shows a notice and keeps sending the car's position to the customer", async () => {
      renderHook(() => useBookingLocationBroadcast("b1", true));
      await wait(200);
      const [options, onPosition] = mocks.addWatcher.mock.calls[0];
      expect(options.backgroundMessage).toBeTruthy();
      behind(true);
      await wait(6 * 60_000);
      await act(async () => onPosition({ latitude: 45.51, longitude: -73.6, accuracy: 5 }));
      expect(mocks.nativeRequest).toHaveBeenCalledTimes(1);
      expect(mocks.nativeRequest.mock.calls[0][0].data).toMatchObject({ driver_lat: 45.51, driver_lng: -73.6 });
      expect(mocks.addWatcher).toHaveBeenCalledTimes(1);
    });

    it("The driver's phone stops sharing and removes the notice when the trip ends", async () => {
      const trip = renderHook(({ on }) => useBookingLocationBroadcast("b1", on), { initialProps: { on: true } });
      await wait(200);
      trip.rerender({ on: false });
      expect(mocks.removeWatcher).toHaveBeenCalledWith({ id: "bg1" });
    });

    it("A driver on a trip is not signed out for not touching the screen, but is once it ends", async () => {
      const Trip = ({ on }: { on: boolean }) => {
        useBookingLocationBroadcast("b1", on);
        return <MemoryRouter><IdleLogout /></MemoryRouter>;
      };
      const view = render(<Trip on />);
      await act(async () => { await vi.advanceTimersByTimeAsync(25 * 60_000); });
      expect(mocks.signOut).not.toHaveBeenCalled();
      view.rerender(<Trip on={false} />);
      await act(async () => { await vi.advanceTimersByTimeAsync(11 * 60_000); });
      expect(mocks.signOut).toHaveBeenCalled();
    });
  });
});
