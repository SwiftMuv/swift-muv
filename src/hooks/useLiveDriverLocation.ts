import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { LatLngLiteral } from "@/lib/mapCore";

const QUIET_MS = 5_000;

export type RealtimeState = "connecting" | "live" | "reconnecting";

/**
 * Customer side: subscribes to the booking row and returns the latest
 * driver_lat / driver_lng. Reads the row directly whenever live updates go
 * quiet (a phone can keep a dead connection that still says "live") and
 * reconnects automatically.
 */
export function useLiveDriverLocation(bookingId: string | null | undefined) {
  const [position, setPosition] = useState<LatLngLiteral | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [connection, setConnection] = useState<RealtimeState>("connecting");

  useEffect(() => {
    setPosition(null);
    setUpdatedAt(null);
    if (!bookingId) return;
    let active = true;
    let lastReceived = 0;
    let latest = "";
    let retry: number | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const apply = (row: { driver_lat?: number | null; driver_lng?: number | null; driver_location_updated_at?: string | null }) => {
      if (!active) return;
      const at = row.driver_location_updated_at ? new Date(row.driver_location_updated_at).toISOString() : "";
      if (at < latest) return; // a slow read must not move the car backwards
      if (row.driver_lat != null && row.driver_lng != null) {
        latest = at;
        setPosition({ lat: row.driver_lat, lng: row.driver_lng });
        setUpdatedAt(row.driver_location_updated_at ?? null);
      }
    };

    const fetchOnce = async () => {
      const { data } = await supabase
        .from("bookings")
        .select("driver_lat, driver_lng, driver_location_updated_at" as "id")
        .eq("id", bookingId)
        .maybeSingle();
      if (data) apply(data as never);
    };

    const poll = window.setInterval(() => {
      if (Date.now() - lastReceived >= QUIET_MS) void fetchOnce();
    }, QUIET_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void fetchOnce();
    };
    document.addEventListener("visibilitychange", onVisible);

    const subscribe = () => {
      channel = supabase
        .channel(`live-driver-${bookingId}-${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "bookings", filter: `id=eq.${bookingId}` },
          (payload) => {
            lastReceived = Date.now();
            apply(payload.new as never);
          },
        )
        .subscribe((status) => {
          if (!active) return;
          if (status === "SUBSCRIBED") {
            setConnection("live");
            fetchOnce();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            setConnection("reconnecting");
            if (retry === null) {
              retry = window.setTimeout(() => {
                retry = null;
                if (channel) supabase.removeChannel(channel);
                if (active) subscribe();
              }, 5_000);
            }
          }
        });
    };

    fetchOnce();
    subscribe();
    return () => {
      active = false;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      if (retry !== null) window.clearTimeout(retry);
      if (channel) supabase.removeChannel(channel);
    };
  }, [bookingId]);

  return { position, updatedAt, connection };
}
