import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { applyPublicSiteMetadata } from "@/lib/publicSiteMetadata";
import { ensureLocationPermission } from "@/lib/locationPermission";
import { loadPricingConfig } from "@/lib/pricingConfig";

/**
 * Runs once at app boot:
 *  - asks for location access gracefully (native Android/iOS + web)
 *  - loads admin-configured pricing rates into the client pricing engine
 *  - keeps public website head tags in sync with the current page
 */
const AppBootstrap = () => {
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) applyPublicSiteMetadata(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    ensureLocationPermission().catch(() => {});
    loadPricingConfig().catch(() => {});
    // Pick up admin pricing changes when the app regains focus.
    const refresh = () => loadPricingConfig().catch(() => {});
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  return null;
};

export default AppBootstrap;
