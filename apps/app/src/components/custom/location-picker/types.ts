import type { TDeliveryZone, TFoundAddress } from '@fitpack/api-client';
import type { ReactNode } from 'react';

export type TLatLng = { lat: number; lng: number };

export type TLocationPickerProps = {
  city: { name: string; slug: string; centerLat: number; centerLng: number };
  value: TLatLng | null;
  onChange: (value: TLatLng, source: 'USER_PINNED' | 'DEVICE_LOCATION') => void;
  /** Do we deliver to the pin; shown between the search and the map. */
  status: ReactNode;
  /** An address chosen in the search, to fill in the street form. */
  onFound: (address: TFoundAddress) => void;
};

export type TMapProps = {
  center: TLatLng;
  /** Already placed before (coming back to this screen): open close to it. */
  isPlaced: boolean;
  zones: readonly TDeliveryZone[];
  flyTo: TLatLng | null;
  onMove: (center: TLatLng, zoom: number) => void;
};
