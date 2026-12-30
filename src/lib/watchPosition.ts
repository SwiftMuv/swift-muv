import { Capacitor, registerPlugin } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

export const POSITION_INTERVAL_MS = 3_000;
/** A watch that has been silent this long is restarted: Android can drop it without an error. */
const SILENT_MS = 15_000;

type Reading = { coords: { latitude: number; longitude: number; accuracy: number } };

interface Options {
  onError?: () => void;
  /** Keep going while another app is in front. Android shows this as a permanent notice. */
  background?: { title: string; message: string };
}

/**
 * Follows the device's position on phones and in browsers until the returned
 * function is called. Ask for location permission before starting it.
 */
export function watchDevicePosition(onReading: (reading: Reading) => void, { onError, background }: Options = {}): () => void {
  let stopped = false;
  let lastReading = 0;
  const receive = (reading: Reading) => {
    lastReading = Date.now();
    if (!stopped) onReading(reading);
  };
  const fail = () => {
    if (!stopped) onError?.();
  };

  if (!Capacitor.isNativePlatform()) {
    if (typeof navigator === "undefined" || !navigator.geolocation) return () => {};
    const id = navigator.geolocation.watchPosition(receive, fail, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 20_000,
    });
    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(id);
    };
  }

  const inBackground = background && Capacitor.isPluginAvailable("BackgroundGeolocation");
  const open = () =>
    inBackground
      ? BackgroundGeolocation.addWatcher(
          { backgroundTitle: background.title, backgroundMessage: background.message, requestPermissions: false, stale: false, distanceFilter: 0 },
          (position, error) => {
            if (position) receive({ coords: position });
            else if (error) fail();
          },
        )
      : Geolocation.watchPosition(
          {
            enableHighAccuracy: true,
            timeout: 20_000,
            maximumAge: 0,
            // Android otherwise uses `timeout` as the interval: one reading every 20s.
            interval: POSITION_INTERVAL_MS,
            minimumUpdateInterval: 1_000,
          },
          (reading, error) => {
            if (!error && reading) receive(reading);
          },
        );
  const close = (id: string | null) => {
    if (id) (inBackground ? BackgroundGeolocation.removeWatcher({ id }) : Geolocation.clearWatch({ id })).catch(() => {});
  };

  let watchId: string | null = null;
  const start = async () => {
    lastReading = Date.now();
    const id = await open();
    if (stopped) return close(id);
    // The new watch is open before the old one closes, so the background notice never drops.
    close(watchId);
    watchId = id;
  };
  const watchdog = window.setInterval(() => {
    // Android refuses to start background location from behind another app, so wait for the app to return.
    if (inBackground && document.visibilityState !== "visible") return;
    if (Date.now() - lastReading >= SILENT_MS) start().catch(fail);
  }, 5_000);
  start().catch(fail);

  return () => {
    stopped = true;
    window.clearInterval(watchdog);
    close(watchId);
  };
}
