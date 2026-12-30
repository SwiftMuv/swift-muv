let holds = 0;

/**
 * Marks a trip as live until the returned function is called. While one is,
 * the idle sign-out waits: a driver following the road or a customer watching
 * the map does not touch the screen, and signing them out would stop the car.
 */
export function holdLiveTrip(): () => void {
  let released = false;
  holds += 1;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
  };
}

export const isTripLive = () => holds > 0;
