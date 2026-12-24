import type { TFoundAddress } from '@fitpack/api-client';

export type TLatLng = { latitude: number; longitude: number };

export type TLocationMapProps = {
  citySlug: string;
  initialCenter: TLatLng;
  /** Already placed before: open close to it instead of on the whole area. */
  isPlaced: boolean;
  onChange: (center: TLatLng, source: 'USER_PINNED' | 'DEVICE_LOCATION') => void;
  /** An address chosen in the search, to fill in the street form. */
  onFound: (address: TFoundAddress) => void;
};
