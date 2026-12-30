/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { useGoogleMaps } from "@/hooks/useGoogleMaps";
import {
  SWIFTMUV_DARK_MAP_STYLES,
  SWIFTMUV_DEFAULT_CENTER,
  ROUTE_CASING,
  ROUTE_LINE,
  TRACKING_ROUTE_CASING,
  TRACKING_ROUTE_LINE,
  driverIcon,
  googleBoundsFor,
  haversineKm,
  isValidLatLng,
  markerSymbol,
  type LatLngLiteral,
} from "@/lib/mapCore";
import { createGlider } from "@/lib/vehicleMotion";
import { cn } from "@/lib/utils";
import { Capacitor } from "@capacitor/core";
import IosRouteMap from "./IosRouteMap";
import { usesHostedMap } from "@/lib/hostedMapProtocol";

interface GoogleRouteMapProps {
  pickup?: LatLngLiteral | null;
  dropoff?: LatLngLiteral | null;
  driver?: LatLngLiteral | null;
  className?: string;
  routeMode?: "straight" | "directions";
  /** Explicit driving route path (from the backend). Drawn instead of a straight line. */
  routePath?: LatLngLiteral[] | null;
  fitMode?: "always" | "smart";
  rounded?: boolean;
  showLiveBadge?: boolean;
  /** Track the device GPS position and show it as a live blue dot. */
  showUserLocation?: boolean;
  /** The same dot at a position the caller follows (the phone app, for the hosted map). */
  userLocation?: LatLngLiteral | null;
  fallbackText?: string;
  onEtaUpdate?: (minutes: number) => void;
}


const defaultPadding: google.maps.Padding = { top: 80, right: 48, bottom: 340, left: 48 };
const compactPadding: google.maps.Padding = { top: 40, right: 40, bottom: 40, left: 40 };

/** Driving further than this from where the car was first seen starts the follow camera. */
const FOLLOW_AFTER_KM = 0.03;
const FOLLOW_ZOOM = 16;
/** After the viewer drags the map, leave it where they put it for this long. */
const FOLLOW_PAUSE_MS = 15_000;
/** Directions are only asked for again once the car has moved this far. */
const REROUTE_KM = 0.15;

export const GoogleRouteMap = (props: GoogleRouteMapProps) => {
  if (usesHostedMap(Capacitor.getPlatform())) {
    return <IosRouteMap {...props} />;
  }
  return <BrowserGoogleRouteMap {...props} />;
};

export const BrowserGoogleRouteMap = ({
  pickup,
  dropoff,
  driver,
  className,
  routeMode = "straight",
  routePath,
  fitMode = "always",
  rounded = false,
  showLiveBadge = false,
  showUserLocation = false,
  userLocation = null,
  fallbackText = "Loading map…",

  onEtaUpdate,
}: GoogleRouteMapProps) => {
  const { ready, error } = useGoogleMaps(true);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRefs = useRef<Record<"pickup" | "dropoff" | "driver", google.maps.Marker | null>>({
    pickup: null,
    dropoff: null,
    driver: null,
  });
  const routeRefs = useRef<{ casing: google.maps.Polyline | null; line: google.maps.Polyline | null }>({
    casing: null,
    line: null,
  });
  const directionsRef = useRef<google.maps.DirectionsService | null>(null);
  const hasFittedRef = useRef(false);
  const routeKeyRef = useRef("");
  const followRef = useRef<{ from: LatLngLiteral | null; active: boolean; pausedUntil: number }>({
    from: null,
    active: false,
    pausedUntil: 0,
  });
  const gliderRef = useRef<ReturnType<typeof createGlider> | null>(null);
  if (!gliderRef.current) {
    gliderRef.current = createGlider((point) => markerRefs.current.driver?.setPosition(point));
  }

  const validPickup = isValidLatLng(pickup) ? pickup : null;
  const validDropoff = isValidLatLng(dropoff) ? dropoff : null;
  const validDriver = isValidLatLng(driver) ? driver : null;

  // Where the drawn route starts. It trails the live car so that every GPS
  // reading does not trigger a paid directions request.
  const [routeDriver, setRouteDriver] = useState<LatLngLiteral | null>(validDriver);
  useEffect(() => {
    setRouteDriver((prev) => {
      if (!validDriver) return null;
      return prev && haversineKm(prev, validDriver) < REROUTE_KM ? prev : validDriver;
    });
  }, [validDriver?.lat, validDriver?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the latest proposed center in a ref so the init effect can stay
  // stable (deps [ready] only). A changing center must NOT re-run init: the
  // re-run exits early once mapRef.current exists, which previously killed
  // the ResizeObserver/orientation resize handling for the map's lifetime.
  const initialCenter = validDriver ?? validPickup ?? validDropoff ?? SWIFTMUV_DEFAULT_CENTER;
  const initialCenterRef = useRef(initialCenter);
  initialCenterRef.current = initialCenter;

  useEffect(() => {
    const element = containerRef.current;
    if (!ready || !element || mapRef.current) return;

    const maps = window.google.maps;
    mapRef.current = new maps.Map(element, {
      center: initialCenterRef.current,
      zoom: 13,
      disableDefaultUI: true,
      clickableIcons: false,
      gestureHandling: "greedy",
      // JSON dark styles need a raster roadmap, not a cloud/vector Map ID.
      mapTypeId: maps.MapTypeId.ROADMAP,
      renderingType: maps.RenderingType.RASTER,
      backgroundColor: "#0B0F14",
      styles: SWIFTMUV_DARK_MAP_STYLES,
    });
    directionsRef.current = new maps.DirectionsService();
    mapRef.current.addListener("dragstart", () => {
      followRef.current.pausedUntil = Date.now() + FOLLOW_PAUSE_MS;
    });

    // The booking sheet and native WebView often resize after mount; without a
    // resize nudge Google Maps keeps a stale (sometimes zero) viewport and
    // paints only the empty background canvas.
    const nudge = () => {
      const map = mapRef.current;
      if (!map) return;
      const center = map.getCenter();
      maps.event.trigger(map, "resize");
      if (center) map.setCenter(center);
    };
    const observer = new ResizeObserver(() => nudge());
    observer.observe(element);
    const timers = [60, 250, 800].map((ms) => window.setTimeout(nudge, ms));
    window.addEventListener("orientationchange", nudge);

    return () => {
      observer.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("orientationchange", nudge);
    };
  }, [ready]);

  // Live device location (blue dot) — keeps the background map "alive" before
  // the customer has picked pickup/drop-off points.
  const [deviceLocation, setDeviceLocation] = useState<LatLngLiteral | null>(null);
  useEffect(() => {
    if (!ready || !showUserLocation || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => setDeviceLocation({ lat: coords.latitude, lng: coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [ready, showUserLocation]);

  const dotRef = useRef<google.maps.Marker | null>(null);
  const dotGliderRef = useRef<ReturnType<typeof createGlider> | null>(null);
  if (!dotGliderRef.current) dotGliderRef.current = createGlider((point) => dotRef.current?.setPosition(point));
  const dot = isValidLatLng(userLocation) ? userLocation : deviceLocation;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !dot) return;
    const maps = window.google.maps;
    if (!dotRef.current) {
      dotRef.current = new maps.Marker({
        map,
        position: dot,
        zIndex: 8,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 7,
          fillColor: "#4285F4",
          fillOpacity: 1,
          strokeColor: "#FFFFFF",
          strokeWeight: 3,
        },
      });
      if (!validPickup && !validDropoff && !validDriver) {
        map.setCenter(dot);
        map.setZoom(15);
      }
    }
    dotGliderRef.current?.moveTo(dot);
    // Until a trip is being planned, keep a moving customer on the map.
    if (!validDropoff && !validDriver && Date.now() >= followRef.current.pausedUntil && map.getBounds()?.contains(dot) === false) {
      map.panTo(dot);
    }
  }, [ready, dot?.lat, dot?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    const maps = window.google.maps;

    const syncMarker = (key: "pickup" | "dropoff" | "driver", position: LatLngLiteral | null) => {
      const existing = markerRefs.current[key];
      if (!position) {
        existing?.setMap(null);
        markerRefs.current[key] = null;
        if (key === "driver") gliderRef.current?.stop();
        return;
      }
      if (existing) {
        if (key === "driver") gliderRef.current?.moveTo(position);
        else existing.setPosition(position);
        return;
      }
      markerRefs.current[key] = new maps.Marker({
        map,
        position,
        icon: key === "driver" ? driverIcon(maps) : markerSymbol(maps, key),
        zIndex: key === "driver" ? 5 : 3,
      });
      if (key === "driver") gliderRef.current?.moveTo(position);
    };

    syncMarker("pickup", validPickup);
    syncMarker("dropoff", validDropoff);
    syncMarker("driver", validDriver);
  }, [ready, validDropoff, validDriver, validPickup]);

  // A new next stop (pick-up reached, now to drop-off) starts from the overview again.
  useEffect(() => {
    followRef.current = { from: null, active: false, pausedUntil: 0 };
    hasFittedRef.current = false;
  }, [validPickup?.lat, validPickup?.lng, validDropoff?.lat, validDropoff?.lng]);

  // Once the car is really driving, zoom to street level and keep it in view.
  // On the whole-route overview a moving car shifts by about a pixel at a time.
  useEffect(() => {
    const map = mapRef.current;
    const element = containerRef.current;
    if (!ready || !map || !element || !showLiveBadge || !validDriver) return;
    const follow = followRef.current;
    if (!follow.from) follow.from = validDriver;
    if (Date.now() < follow.pausedUntil) return;

    // Tall maps are partly covered by the trip sheet, so aim above the middle.
    const tall = element.clientHeight > 500;
    const aim = tall ? 0.3 : 0.5;
    const centerOnCar = () => {
      const projection = map.getProjection();
      const point = projection?.fromLatLngToPoint(new window.google.maps.LatLng(validDriver.lat, validDriver.lng));
      if (!projection || !point) return map.panTo(validDriver);
      point.y += ((0.5 - aim) * element.clientHeight) / 2 ** (map.getZoom() ?? FOLLOW_ZOOM);
      map.panTo(projection.fromPointToLatLng(point) ?? validDriver);
    };

    if (!follow.active) {
      if (haversineKm(follow.from, validDriver) < FOLLOW_AFTER_KM) return;
      follow.active = true;
      if ((map.getZoom() ?? 0) < FOLLOW_ZOOM) map.setZoom(FOLLOW_ZOOM);
      centerOnCar();
      return;
    }
    const bounds = map.getBounds();
    if (!bounds) return centerOnCar();
    const ne = bounds.getNorthEast();
    const sw = bounds.getSouthWest();
    const x = (validDriver.lng - sw.lng()) / (ne.lng() - sw.lng());
    const y = (ne.lat() - validDriver.lat) / (ne.lat() - sw.lat());
    if (x < 0.25 || x > 0.75 || y < (tall ? 0.15 : 0.25) || y > (tall ? 0.45 : 0.75)) centerOnCar();
  }, [ready, showLiveBadge, validDriver?.lat, validDriver?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    const maps = window.google.maps;
    // Tracking mode: route from the driver's live position to the next stop
    // (pickup first, then drop-off) so the customer sees the path being taken
    // and a real driving ETA. Falls back to pickup → drop-off before the
    // first driver GPS fix arrives.
    const origin = routeMode === "directions" ? (routeDriver ?? validPickup) : validPickup;
    const destination = routeMode === "directions" ? (validDropoff ?? validPickup) : validDropoff;
    // With a live driver and both stops set, route driver → pickup → drop-off
    // so the polyline passes through the pickup point (the customer's stop)
    // and the reported ETA is the time until the driver reaches the pickup.
    const viaPickup = routeMode === "directions" && Boolean(routeDriver && validPickup && validDropoff);
    const pathBase = [routeDriver, validPickup, validDropoff].filter(isValidLatLng);
    const explicitPath = (routePath ?? []).filter(isValidLatLng);
    const routeKey = [routeMode, explicitPath.length, explicitPath[0]?.lat, explicitPath[explicitPath.length - 1]?.lng, origin?.lat, origin?.lng, destination?.lat, destination?.lng, validDropoff?.lat, validDropoff?.lng].join("|");
    if (routeKey === routeKeyRef.current) return;
    routeKeyRef.current = routeKey;

    const clearRoute = () => {
      routeRefs.current.casing?.setMap(null);
      routeRefs.current.line?.setMap(null);
      routeRefs.current = { casing: null, line: null };
    };

    const fitPath = (path: LatLngLiteral[]) => {
      if (followRef.current.active) return;
      const boundsPoints = [...path, validDropoff].filter(isValidLatLng);
      if (!boundsPoints.length) return;
      const bounds = googleBoundsFor(maps, boundsPoints);
      if (boundsPoints.length === 1) {
        map.setCenter(boundsPoints[0]);
        map.setZoom(14);
        return;
      }
      const padding = showLiveBadge || fitMode === "smart" ? compactPadding : defaultPadding;
      if (fitMode === "always" || !hasFittedRef.current) {
        map.fitBounds(bounds, padding);
        hasFittedRef.current = true;
        return;
      }
      const visible = map.getBounds();
      const allVisible = visible && boundsPoints.every((point) => visible.contains(point));
      if (!allVisible) map.panToBounds(bounds, padding);
    };

    const drawRoute = (path: LatLngLiteral[]) => {
      clearRoute();
      if (path.length < 2) {
        fitPath(pathBase);
        return;
      }
      const routeStyle = routeMode === "directions" ? TRACKING_ROUTE_LINE : ROUTE_LINE;
      const casingStyle = routeMode === "directions" ? TRACKING_ROUTE_CASING : ROUTE_CASING;
      routeRefs.current.casing = new maps.Polyline({ ...casingStyle, path, map });
      routeRefs.current.line = new maps.Polyline({ ...routeStyle, path, map });
      fitPath(path);
    };

    if (explicitPath.length >= 2) {
      drawRoute(explicitPath);
      return;
    }

    if (!origin || !destination) {
      clearRoute();
      fitPath(pathBase);
      return;
    }

    if (routeMode !== "directions") {
      drawRoute([origin, destination]);
      return;
    }

    directionsRef.current?.route(
      {
        origin,
        destination,
        travelMode: maps.TravelMode.DRIVING,
        ...(viaPickup && validPickup ? { waypoints: [{ location: validPickup, stopover: true }] } : {}),
      },
      (result, status) => {
        // Ignore answers for a route that has since been replaced, or a closed map.
        if (routeKeyRef.current !== routeKey || mapRef.current !== map) return;
        if (status === maps.DirectionsStatus.OK && result?.routes?.[0]) {
          const route = result.routes[0];
          const routePath = route.overview_path.map((point) => ({ lat: point.lat(), lng: point.lng() }));
          drawRoute(routePath);
          const seconds = route.legs?.[0]?.duration?.value;
          // With a live driver the customer-facing ETA is the time to the
          // pickup point (the first leg), not the full driver → drop-off trip.
          // Before a driver is assigned the route is pickup → drop-off and no
          // ETA is reported; callers fall back to their own estimates.
          if (routeDriver && typeof seconds === "number") onEtaUpdate?.(Math.max(1, Math.round(seconds / 60)));
          return;
        }
        drawRoute([origin, ...(viaPickup && validPickup ? [validPickup] : []), destination].filter(isValidLatLng));
      },
    );
  }, [fitMode, onEtaUpdate, ready, routeMode, routePath, showLiveBadge, validDropoff, routeDriver, validPickup]);

  useEffect(
    () => () => {
      gliderRef.current?.stop();
      dotGliderRef.current?.stop();
      dotRef.current?.setMap(null);
      dotRef.current = null;
      routeRefs.current.casing?.setMap(null);
      routeRefs.current.line?.setMap(null);
      markerRefs.current.pickup?.setMap(null);
      markerRefs.current.dropoff?.setMap(null);
      markerRefs.current.driver?.setMap(null);
      mapRef.current = null;
    },
    [],
  );

  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-background", rounded && "rounded-2xl", className)}>
      <div ref={containerRef} className={cn("h-full w-full bg-background", error && "invisible")} />

      {(!ready || error) && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex min-h-24 items-center justify-center bg-background px-6 text-center text-xs text-muted-foreground">
          {error ? `Map unavailable — ${error}` : fallbackText}
        </div>
      )}


      {showLiveBadge && (
        <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-background/80 px-3 py-1.5 shadow-md backdrop-blur-sm">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent" />
          </span>
          <span className="text-xs font-semibold text-foreground">LIVE</span>
        </div>
      )}
    </div>
  );
};
