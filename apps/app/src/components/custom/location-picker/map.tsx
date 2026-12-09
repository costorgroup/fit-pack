'use client';

import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { useEffect } from 'react';
import { publicEnv } from '@/lib/env';
import type { TLatLng } from './types';

type TMapProps = {
  center: TLatLng;
  flyTo: TLatLng | null;
  onMove: (center: TLatLng) => void;
};

const Events = ({ onMove }: { onMove: (center: TLatLng) => void }) => {
  useMapEvents({
    moveend: (event) => {
      const c = event.target.getCenter();
      onMove({ lat: c.lat, lng: c.lng });
    },
  });
  return null;
};

const FlyTo = ({ target }: { target: TLatLng | null }) => {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView([target.lat, target.lng], Math.max(map.getZoom(), 17));
  }, [map, target]);
  return null;
};

/** Leaflet map (browser-only; loaded with next/dynamic and ssr: false). */
const LeafletMap = ({ center, flyTo, onMove }: TMapProps) => (
  <MapContainer center={[center.lat, center.lng]} zoom={15} scrollWheelZoom>
    <TileLayer url={publicEnv.mapTileUrl} attribution={publicEnv.mapAttribution} />
    <Events onMove={onMove} />
    <FlyTo target={flyTo} />
  </MapContainer>
);

export default LeafletMap;
