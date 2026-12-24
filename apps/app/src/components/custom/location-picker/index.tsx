'use client';

import { unwrap } from '@fitpack/api-client';
import { Button } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { api } from '@/lib/api';
import { AddressSearch } from './address-search';
import { SLegend, SMapBox, SPin, SSwatch, SToolbar, SWrapper } from './styles';
import type { TLatLng, TLocationPickerProps } from './types';

const LeafletMap = dynamic(() => import('./map'), { ssr: false });

/** Below this the pin covers several buildings. */
const PRECISE_ZOOM = 16;

/**
 * Pin a delivery location: type the address, use the device's location, or move the map under
 * the fixed pin. The delivery area is drawn in green and, where the price may be higher, yellow.
 */
export const LocationPicker = ({
  city,
  value,
  status,
  onChange,
  onFound,
}: TLocationPickerProps) => {
  const [flyTo, setFlyTo] = useState<TLatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(PRECISE_ZOOM);
  const [start] = useState(value);
  const zones = useQuery({
    queryKey: ['public', 'delivery-zones', city.slug],
    queryFn: () =>
      unwrap(api.GET('/v1/public/delivery-zones', { params: { query: { city: city.slug } } })),
    staleTime: 5 * 60_000,
  });
  const isExtraUsed = zones.data?.some((z) => Number(z.surcharge) > 0) ?? false;

  const useMyLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoError('Pregledač ne podržava određivanje lokacije.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { lat: position.coords.latitude, lng: position.coords.longitude };
        setFlyTo(next);
        onChange(next, 'DEVICE_LOCATION');
        setLocating(false);
      },
      () => {
        setGeoError('Lokacija nije dostupna. Pomerite mapu ručno.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <SWrapper>
      <AddressSearch
        citySlug={city.slug}
        onPick={(address) => {
          setGeoError(null);
          setFlyTo({ lat: address.lat, lng: address.lng });
          onFound(address);
        }}
      />
      {status}
      <SMapBox role="group" aria-label="Mapa za izbor lokacije">
        {/* The first view shows the whole area, so the map waits for it. */}
        {!zones.isPending && (
          <LeafletMap
            center={start ?? { lat: city.centerLat, lng: city.centerLng }}
            isPlaced={!!start}
            zones={zones.data ?? []}
            flyTo={flyTo}
            onMove={(center, nextZoom) => {
              setZoom(nextZoom);
              onChange(center, 'USER_PINNED');
            }}
          />
        )}
        <SPin aria-hidden="true" />
      </SMapBox>
      <SLegend>
        <li>
          <SSwatch $extra={false} aria-hidden="true" />
          Zona A (0–5 km): Totalna pokrivenost (besplatna dostava)
        </li>
        {isExtraUsed && (
          <li>
            <SSwatch $extra aria-hidden="true" />
            Zona B (5–10 km): Delimična pokrivenost (blago skuplji paketi)
          </li>
        )}
      </SLegend>
      <SToolbar>
        <span role="status">
          {geoError ??
            (zoom < PRECISE_ZOOM
              ? 'Približite mapu da pin bude tačno na ulazu.'
              : 'Pin treba da bude tačno na ulazu u zgradu.')}
        </span>
        <Button
          variant="secondary"
          onClick={useMyLocation}
          loading={locating}
          loadingLabel="Tražim…"
        >
          Koristi moju lokaciju
        </Button>
      </SToolbar>
    </SWrapper>
  );
};
