'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import {
  GeoJSON,
  type GeoJSONProps,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { publicEnv } from '@/lib/public-env';
import { hasSurcharge } from './surcharge';
import type { TLatLng, TZoneMapProps } from './types';

const Events = ({ onMove }: { onMove: (center: TLatLng) => void }) => {
  useMapEvents({
    moveend: (event) => {
      const { lat, lng } = event.target.getCenter();
      onMove({ lat, lng });
    },
  });
  return null;
};

const FlyTo = ({ target }: { target: TLatLng | null }) => {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView([target.lat, target.lng], 16);
  }, [map, target]);
  return null;
};

/** Leaflet map (browser-only; loaded with next/dynamic and ssr: false). */
const ZoneMap = ({ center, zones, flyTo, onMove }: TZoneMapProps) => {
  const outlines = zones.map((z) => z.geometry as unknown as GeoJSONProps['data']);
  // Zones without a surcharge last: where the two circles touch, the green line is on top.
  const order = zones
    .map((_, i) => i)
    .sort((a, b) => Number(hasSurcharge(zones[b]!)) - Number(hasSurcharge(zones[a]!)));
  const bounds = L.featureGroup(outlines.map((z) => L.geoJSON(z))).getBounds();
  const view = bounds.isValid()
    ? { bounds, boundsOptions: { padding: [24, 24] as [number, number] } }
    : { center: [center.lat, center.lng] as [number, number], zoom: 13 };
  return (
    // The wheel scrolls the page, not the map; the buttons, pinch and keyboard zoom.
    <MapContainer {...view} scrollWheelZoom={false}>
      <TileLayer url={publicEnv.mapTileUrl} attribution={publicEnv.mapAttribution} />
      {order.map((i) => (
        <GeoJSON
          key={i}
          data={outlines[i]!}
          interactive={false}
          style={{ className: hasSurcharge(zones[i]!) ? 'fp-zone fp-zone-extra' : 'fp-zone' }}
        />
      ))}
      <Events onMove={onMove} />
      <FlyTo target={flyTo} />
    </MapContainer>
  );
};

export default ZoneMap;
