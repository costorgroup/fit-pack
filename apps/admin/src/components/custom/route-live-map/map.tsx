'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { Circle, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { publicEnv } from '@/lib/env';
import type { TMapStop, TMe, TPoint } from './types';

const stopIcon = (s: TMapStop) =>
  L.divIcon({
    className: `fp-stop fp-stop--${s.tone}`,
    html: `<span>${s.sequence}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

const kitchenIcon = L.divIcon({
  className: 'fp-kitchen',
  html: '<span aria-hidden="true">K</span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const meIcon = L.divIcon({
  className: 'fp-me',
  html: '<span aria-hidden="true"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

/** Centres on the driver when asked ("Moja lokacija"), or once when there is no route. */
const FocusMe = ({ me, focus, alone }: { me: TMe | null; focus: number; alone: boolean }) => {
  const map = useMap();
  const known = me !== null;
  useEffect(() => {
    if (me && (focus > 0 || alone)) map.setView([me.lat, me.lng], 16);
    // Only on request (or the first fix without a route), not on every position update.
  }, [map, focus, known]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

const Fit = ({ points }: { points: TPoint[] }) => {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(';');
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0]!.lat, points[0]!.lng], 14);
      return;
    }
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), {
      padding: [28, 28],
      maxZoom: 16,
    });
    // Refit only when the stops change, not on every render.
  }, [map, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};

/** Leaflet map of one route (browser-only; loaded with next/dynamic and ssr: false). */
const RouteLeafletMap = ({
  kitchen,
  stops,
  line,
  me,
  focusMe,
}: {
  kitchen: TPoint;
  stops: TMapStop[];
  line: TPoint[];
  me: TMe | null;
  focusMe: number;
}) => (
  <MapContainer center={[kitchen.lat, kitchen.lng]} zoom={13} scrollWheelZoom={false}>
    <TileLayer url={publicEnv.mapTileUrl} attribution={publicEnv.mapAttribution} />
    {line.length > 1 && (
      <Polyline
        positions={line.map((p) => [p.lat, p.lng])}
        pathOptions={{ color: '#4D7B14', weight: 5, opacity: 0.85 }}
      />
    )}
    <Marker position={[kitchen.lat, kitchen.lng]} icon={kitchenIcon}>
      <Tooltip>Kuhinja (preuzimanje)</Tooltip>
    </Marker>
    {stops.map((s) => (
      <Marker key={s.id} position={[s.lat, s.lng]} icon={stopIcon(s)}>
        <Tooltip>
          {s.sequence}. {s.label}
        </Tooltip>
      </Marker>
    ))}
    {me && (
      <>
        <Circle
          center={[me.lat, me.lng]}
          radius={Math.min(me.accuracy, 500)}
          pathOptions={{ color: '#2563EB', weight: 1, fillOpacity: 0.12 }}
        />
        <Marker position={[me.lat, me.lng]} icon={meIcon} zIndexOffset={1000}>
          <Tooltip>Vi ste ovde (±{Math.round(me.accuracy)} m)</Tooltip>
        </Marker>
      </>
    )}
    <Fit points={stops.length ? [kitchen, ...stops] : [kitchen]} />
    <FocusMe me={me} focus={focusMe} alone={stops.length === 0} />
  </MapContainer>
);

export default RouteLeafletMap;
