export type TPoint = { lat: number; lng: number };

export type TMapStop = TPoint & {
  id: string;
  sequence: number;
  label: string;
  /** next = where the driver goes now; done / failed / pending. */
  tone: 'next' | 'pending' | 'done' | 'failed';
};

/** The device's own position (browser geolocation), accuracy in metres. */
export type TMe = TPoint & { accuracy: number };

export type TRouteLiveMapProps = {
  /** No route: only the kitchen and, when known, the driver's own position. */
  routeId: string | null;
  /** Whose endpoint draws the line: the dispatcher's or the driver's own route. */
  audience: 'admin' | 'driver';
  kitchen: TPoint;
  stops: TMapStop[];
  me?: TMe | null;
  /** Increases each time the driver asks to centre the map on themselves. */
  focusMe?: number;
};
