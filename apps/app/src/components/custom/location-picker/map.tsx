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
import { publicEnv } from '@/lib/env';
import type { TLatLng, TMapProps } from './types';

const STREET_ZOOM = 17;

const Events = ({ onMove }: Pick<TMapProps, 'onMove'>) => {
  useMapEvents({
    moveend: ({ target }) => {
      const { lat, lng } = target.getCenter();
      onMove({ lat, lng }, target.getZoom());
    },
  });
  return null;
};

const FlyTo = ({ target }: { target: TLatLng | null }) => {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView([target.lat, target.lng], Math.max(map.getZoom(), STREET_ZOOM));
  }, [map, target]);
  return null;
};

/** Leaflet map (browser-only; loaded with next/dynamic and ssr: false). */
const LeafletMap = ({ center, isPlaced, zones, flyTo, onMove }: TMapProps) => {
  // Yellow under green: where the two circles touch, the green line is on top.
  const layers = zones
    .map((zone, i) => ({
      key: i,
      data: zone.geometry as unknown as GeoJSONProps['data'],
      isExtra: Number(zone.surcharge) > 0,
    }))
    .sort((a, b) => Number(b.isExtra) - Number(a.isExtra));
  const bounds = L.featureGroup(layers.map((z) => L.geoJSON(z.data))).getBounds();
  const view =
    !isPlaced && bounds.isValid()
      ? { bounds, boundsOptions: { padding: [12, 12] as [number, number] } }
      : { center: [center.lat, center.lng] as [number, number], zoom: isPlaced ? STREET_ZOOM : 15 };
  return (
    <MapContainer {...view} scrollWheelZoom>
      <TileLayer url={publicEnv.mapTileUrl} attribution={publicEnv.mapAttribution} />
      {layers.map((z) => (
        <GeoJSON
          key={z.key}
          data={z.data}
          interactive={false}
          style={{ className: z.isExtra ? 'fp-zone fp-zone-extra' : 'fp-zone' }}
        />
      ))}
      <Events onMove={onMove} />
      <FlyTo target={flyTo} />
    </MapContainer>
  );
};

export default LeafletMap;
