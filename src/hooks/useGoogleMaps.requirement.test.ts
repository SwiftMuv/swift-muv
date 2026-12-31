import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const openAt = async (address: string) => {
  const url = new URL(address);
  vi.stubGlobal("location", { protocol: url.protocol, hostname: url.hostname, origin: url.origin, href: url.href });
  const { loadGoogleMaps } = await import("./useGoogleMaps");
  void loadGoogleMaps().catch(() => undefined);
  const script = document.getElementById("swiftmuv-google-maps-js") as HTMLScriptElement;
  return new URL(script.src).searchParams.get("key");
};

describe("Maps work on the website's own address", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY", "website-key");
    vi.stubEnv("VITE_GOOGLE_MAPS_BROWSER_KEY", "phone-key");
  });
  afterEach(() => {
    document.getElementById("swiftmuv-google-maps-js")?.remove();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it.each(["https://swiftmuv.com/book", "https://www.swiftmuv.com/book", "https://swift-muv.lovable.app/book"])(
    "A visitor opening %s gets the map access meant for the website",
    async (address) => {
      expect(await openAt(address)).toBe("website-key");
    },
  );

  it("A customer in the phone app keeps the map access meant for the app", async () => {
    expect(await openAt("https://localhost/book")).toBe("phone-key");
  });
});
