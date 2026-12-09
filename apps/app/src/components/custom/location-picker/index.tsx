'use client';

import { Button } from '@fitpack/ui-web';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { SMapBox, SPin, SToolbar, SWrapper } from './styles';
import type { TLatLng, TLocationPickerProps } from './types';

const LeafletMap = dynamic(() => import('./map'), { ssr: false });

/** Pin a delivery location by moving the map under a fixed center pin, or use device GPS. */
export const LocationPicker = ({ initialCenter, value, onChange }: TLocationPickerProps) => {
  const [flyTo, setFlyTo] = useState<TLatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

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
      <SMapBox role="group" aria-label="Mapa za izbor lokacije">
        <LeafletMap
          center={value ?? initialCenter}
          flyTo={flyTo}
          onMove={(c) => onChange(c, 'USER_PINNED')}
        />
        <SPin aria-hidden="true" />
      </SMapBox>
      <SToolbar>
        <span role="status">
          {geoError ?? 'Pomerite mapu tako da je pin tačno na ulazu u zgradu.'}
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
