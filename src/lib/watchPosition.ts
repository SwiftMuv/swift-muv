import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";

export const POSITION_INTERVAL_MS = 3_000;
/** A watch that has been silent this long is restarted: Android can drop it without an error. */
const SILENT_MS = 15_000;

type Reading = { coords: { latitude: number; longitude: number; accuracy: number } };

/**
 * Follows the device's position on phones and in browsers until the returned
 * function is called. Ask for location permission before starting it.
 */
export function watchDevicePosition(onReading: (reading: Reading) => void, onError: () => void = () => {}): () => void {
  let stopped = false;
  const receive = (reading: Reading) => {
    if (!stopped) onReading(reading);
  };
  const fail = () => {
    if (!stopped) onError();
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

  let watchId: string | null = null;
  let lastReading = 0;
  const clear = (id: string | null) => {
    if (id) Geolocation.clearWatch({ id }).catch(() => {});
  };
  const start = async () => {
    lastReading = Date.now();
    const id = await Geolocation.watchPosition(
      {
        enableHighAccuracy: true,
        timeout: 20_000,
        maximumAge: 0,
        // Android otherwise uses `timeout` as the interval: one reading every 20s.
        interval: POSITION_INTERVAL_MS,
        minimumUpdateInterval: 1_000,
      },
      (reading, error) => {
        if (error || !reading) return;
        lastReading = Date.now();
        receive(reading);
      },
    );
    if (stopped) clear(id);
    else watchId = id;
  };
  const watchdog = window.setInterval(() => {
    if (Date.now() - lastReading < SILENT_MS) return;
    clear(watchId);
    watchId = null;
    start().catch(fail);
  }, 5_000);
  start().catch(fail);

  return () => {
    stopped = true;
    window.clearInterval(watchdog);
    clear(watchId);
  };
}
