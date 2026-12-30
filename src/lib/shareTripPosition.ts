import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";

/**
 * Saves the driver's position on the booking. Android slows down web requests
 * from an app that has been behind another one (Google Maps) for a few
 * minutes, so in the background the phone's own network layer sends it.
 */
export async function shareTripPosition(bookingId: string, lat: number, lng: number): Promise<{ message: string } | null> {
  const position = { driver_lat: lat, driver_lng: lng, driver_location_updated_at: new Date().toISOString() };
  if (!Capacitor.isNativePlatform() || document.visibilityState === "visible") {
    const { error } = await supabase.from("bookings").update(position as never).eq("id", bookingId);
    return error;
  }
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return { message: "Not signed in" };
    const response = await CapacitorHttp.request({
      method: "PATCH",
      url: `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/bookings?id=eq.${encodeURIComponent(bookingId)}`,
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${data.session.access_token}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      data: position,
      connectTimeout: 10_000,
      readTimeout: 10_000,
    });
    return response.status < 300 ? null : { message: `Status ${response.status}` };
  } catch (error) {
    return { message: error instanceof Error ? error.message : "Network error" };
  }
}

/** Renews a sign-in that would run out while the app is in the background. */
export async function renewSessionForBackground() {
  const { data } = await supabase.auth.getSession();
  const expiresAt = data.session?.expires_at;
  if (expiresAt && expiresAt * 1000 - Date.now() < 50 * 60_000) await supabase.auth.refreshSession();
}
