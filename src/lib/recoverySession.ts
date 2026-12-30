import type { Session } from "@supabase/supabase-js";

const EMAIL_LINK_METHODS = ["otp", "recovery", "magiclink"];

/**
 * True when the session was opened from an emailed link (such as a password
 * reset) rather than by typing a password. Read from the access token, so it
 * still holds after a page reload, when the link's URL parameters are gone.
 */
export function isEmailLinkSession(session: Pick<Session, "access_token"> | null | undefined): boolean {
  try {
    const payload = session!.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { amr = [] } = JSON.parse(atob(payload)) as { amr?: Array<string | { method: string }> };
    return amr.some((entry) => EMAIL_LINK_METHODS.includes(typeof entry === "string" ? entry : entry.method));
  } catch {
    return false;
  }
}
