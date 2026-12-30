import { haversineKm, type LatLngLiteral } from "@/lib/mapCore";

const MAX_GLIDE_MS = 3_000;

/**
 * Glides a point from where it is now to each new position. The glide lasts as
 * long as the gap since the previous update, so sparse GPS readings look like
 * steady driving while frequent ones are shown immediately.
 */
export function createGlider(draw: (point: LatLngLiteral) => void) {
  let current: LatLngLiteral | null = null;
  let target: LatLngLiteral | null = null;
  let lastUpdate = 0;
  let frame = 0;

  return {
    moveTo(next: LatLngLiteral) {
      if (target && target.lat === next.lat && target.lng === next.lng) return;
      const now = performance.now();
      const duration = Math.min(MAX_GLIDE_MS, now - lastUpdate);
      lastUpdate = now;
      target = next;
      cancelAnimationFrame(frame);
      const from = current;
      // The first fix, or a big jump (GPS back after a gap), is placed directly.
      if (!from || haversineKm(from, next) > 1) {
        current = next;
        draw(next);
        return;
      }
      const step = () => {
        const t = duration > 0 ? Math.min(1, (performance.now() - now) / duration) : 1;
        current = { lat: from.lat + (next.lat - from.lat) * t, lng: from.lng + (next.lng - from.lng) * t };
        draw(current);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      step();
    },
    stop() {
      cancelAnimationFrame(frame);
      current = null;
      target = null;
    },
  };
}
