export type TLatLng = { lat: number; lng: number };

export type TLocationPickerProps = {
  /** Initial map center (e.g. the selected city's center). */
  initialCenter: TLatLng;
  value: TLatLng | null;
  onChange: (value: TLatLng, source: 'USER_PINNED' | 'DEVICE_LOCATION') => void;
};
