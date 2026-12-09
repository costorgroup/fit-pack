export type TLatLng = { latitude: number; longitude: number };

export type TLocationMapProps = {
  initialCenter: TLatLng;
  onChange: (center: TLatLng, source: 'USER_PINNED' | 'DEVICE_LOCATION') => void;
};
