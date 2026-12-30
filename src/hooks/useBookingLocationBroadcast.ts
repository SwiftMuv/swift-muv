import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { supabase } from "@/integrations/supabase/client";
import { ensureLocationPermission } from "@/lib/locationPermission";
import { POSITION_INTERVAL_MS, watchDevicePosition } from "@/lib/watchPosition";

export type BroadcastState = "idle" | "requesting" | "active" | "denied" | "error";


/**
 * Driver side: watches the device GPS while a trip is active and writes
 * driver_lat / driver_lng onto the booking row (throttled to every ~3s).
 */
export function useBookingLocationBroadcast(
  bookingId: string | null | undefined,
  enabled: boolean,
  onPosition?: (lat: number, lng: number, accuracy: number | null) => void,
) {
  const [state, setState] = useState<BroadcastState>("idle");
  const onPosRef = useRef(onPosition);
  onPosRef.current = onPosition;

  useEffect(() => {
    if (!bookingId || !enabled) {
      setState("idle");
      return;
    }
    let cancelled = false;
    let lastSent = 0;
    let stopWatching: (() => void) | null = null;

    const push = async (lat: number, lng: number) => {
      const now = Date.now();
      if (now - lastSent < POSITION_INTERVAL_MS) return;
      lastSent = now;
      const { error } = await supabase
        .from("bookings")
        .update({ driver_lat: lat, driver_lng: lng, driver_location_updated_at: new Date().toISOString() } as never)
        .eq("id", bookingId);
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
      stopWatching = watchDevicePosition(
        (pos) => {
          watching = true;
          setState("active");
          onPosRef.current?.(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy ?? null);
          push(pos.coords.latitude, pos.coords.longitude);
        },
        () => setState((s) => (s === "active" ? s : "error")),
      );
    })();

    return () => {
      cancelled = true;
      stopWatching?.();
    };
  }, [bookingId, enabled]);

  return state;
}
