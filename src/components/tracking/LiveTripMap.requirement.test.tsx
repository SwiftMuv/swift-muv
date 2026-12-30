import { act, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBookingLocationBroadcast } from "@/hooks/useBookingLocationBroadcast";
import LiveTripMap from "./LiveTripMap";

const mocks = vi.hoisted(() => ({
  row: { driver_lat: 45.5, driver_lng: -73.6, driver_location_updated_at: "2026-01-01T10:00:00Z" },
  watchPosition: vi.fn(),
  clearWatch: vi.fn().mockResolvedValue(undefined),
  native: false,
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => (mocks.native ? "android" : "web"), isNativePlatform: () => mocks.native },
  registerPlugin: () => ({}),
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
vi.mock("@/integrations/supabase/client", () => {
  // Says it is live but never delivers a change, like a phone that just woke up.
  const channel = {
    on: () => channel,
    subscribe: (done: (status: string) => void) => { done("SUBSCRIBED"); return channel; },
  };
  return {
    supabase: {
      channel: () => channel,
      removeChannel: vi.fn(),
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...mocks.row } }) }) }),
        update: () => ({ eq: async () => ({ error: null }) }),
      }),
    },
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
});
