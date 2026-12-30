import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { ensureLocationPermission } from "@/lib/locationPermission";
import { holdLiveTrip } from "@/lib/liveTrip";
import { renewSessionForBackground, shareTripPosition } from "@/lib/shareTripPosition";
import { POSITION_INTERVAL_MS, watchDevicePosition } from "@/lib/watchPosition";

export type BroadcastState = "idle" | "requesting" | "active" | "denied" | "error";


/**
 * Driver side: watches the device GPS while a trip is active and writes
 * driver_lat / driver_lng onto the booking row (throttled to every ~3s). On
 * phones it carries on while another app, such as Google Maps, is in front.
 */
export function useBookingLocationBroadcast(
  bookingId: string | null | undefined,
  enabled: boolean,
  onPosition?: (lat: number, lng: number, accuracy: number | null) => void,
  notice: { title: string; message: string } = { title: "SwiftMuv", message: "Sharing your location with your customer" },
) {
  const [state, setState] = useState<BroadcastState>("idle");
  const onPosRef = useRef(onPosition);
  onPosRef.current = onPosition;
  const noticeRef = useRef(notice);
  noticeRef.current = notice;

  useEffect(() => {
    if (!bookingId || !enabled) {
      setState("idle");
      return;
    }
    let cancelled = false;
    let lastSent = 0;
    let stopWatching: (() => void) | null = null;
    const releaseTrip = holdLiveTrip();
    const onHidden = () => {
      if (Capacitor.isNativePlatform() && document.visibilityState === "hidden") void renewSessionForBackground().catch(() => {});
    };
    document.addEventListener("visibilitychange", onHidden);

    const push = async (lat: number, lng: number) => {
      const now = Date.now();
      if (now - lastSent < POSITION_INTERVAL_MS) return;
      lastSent = now;
      const error = await shareTripPosition(bookingId, lat, lng);
      if (error) {
        console.warn("Driver location update failed:", error.message);
        lastSent = 0; // retry on the next GPS reading
      }
    };

    (async () => {
      setState("requesting");
      const perm = await ensureLocationPermission();
      if (cancelled) return;
      if (perm === "denied" || perm === "unavailable") {
        setState("denied");
        return;
      }
      // Quick first fix (cached/low accuracy is fine) so the customer sees the driver immediately.
      let watching = false;
      const first = (lat: number, lng: number, acc: number | null) => {
        // A slow cached fix must not pull the car back behind a live reading.
        if (cancelled || watching) return;
        setState("active");
        onPosRef.current?.(lat, lng, acc);
        lastSent = 0;
        push(lat, lng);
      };
      try {
        if (Capacitor.isNativePlatform()) {
          Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 })
            .then((p) => first(p.coords.latitude, p.coords.longitude, p.coords.accuracy ?? null))
            .catch(() => {});
        } else if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (p) => first(p.coords.latitude, p.coords.longitude, p.coords.accuracy ?? null),
            () => {},
            { enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 },
          );
        }
      } catch { /* watch below still runs */ }
      if (Capacitor.isNativePlatform()) {
        // Android only shows the "sharing your location" notice with this permission; sharing works without it.
        try {
          const { LocalNotifications } = await import("@capacitor/local-notifications");
          if ((await LocalNotifications.checkPermissions()).display !== "granted") await LocalNotifications.requestPermissions();
        } catch { /* sharing continues without the notice */ }
        if (cancelled) return;
      }
      stopWatching = watchDevicePosition(
        (pos) => {
          watching = true;
          setState("active");
          onPosRef.current?.(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy ?? null);
          push(pos.coords.latitude, pos.coords.longitude);
        },
        {
          onError: () => setState((s) => (s === "active" ? s : "error")),
          background: noticeRef.current,
        },
      );
    })();

    return () => {
      cancelled = true;
      stopWatching?.();
      releaseTrip();
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [bookingId, enabled]);

  return state;
}
