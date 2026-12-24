import type { TCity, TDeliveryZone, TPublicPage } from '@fitpack/api-client';

export type TLatLng = { lat: number; lng: number };

export type TDeliveryZonesProps = {
  city: TCity | null;
  /** Active zones: GeoJSON outline and the extra price of a delivery. */
  zones: TDeliveryZone[];
  page: TPublicPage | null;
  /** Sign-up link; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
};

export type TZoneCheckProps = { city: TCity; zones: TDeliveryZone[]; registerUrl: string | null };

export type TZoneMapProps = {
  center: TLatLng;
  zones: TDeliveryZone[];
  flyTo: TLatLng | null;
  onMove: (center: TLatLng) => void;
};
