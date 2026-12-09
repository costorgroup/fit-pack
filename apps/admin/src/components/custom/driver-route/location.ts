'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { TMe } from '../route-live-map/types';

export type TLocationStatus = 'off' | 'asking' | 'on' | 'denied' | 'unavailable' | 'insecure';

/** Why the position is missing, in the driver's words (null when it is shown). */
export const LOCATION_MESSAGES: Record<TLocationStatus, string | null> = {
  off: null,
  asking: 'Tražim vašu lokaciju…',
  on: null,
  denied:
    'Pregledač nema dozvolu za lokaciju. Dozvolite je u podešavanjima pregledača za ovu stranicu, pa pritisnite „Moja lokacija”.',
  unavailable: 'Lokacija trenutno nije dostupna (slab GPS signal). Pokušajte ponovo napolju.',
  insecure:
    'Telefon daje lokaciju samo stranicama otvorenim preko HTTPS-a (ili localhost). Otvorite administraciju preko HTTPS adrese.',
};

/**
 * The phone's position while the driver screen is open (browser geolocation, watched with high
 * accuracy). Nothing is sent to the server: it is shown on the driver's own map only.
 */
export const useDeviceLocation = () => {
  const [status, setStatus] = useState<TLocationStatus>('off');
  const [me, setMe] = useState<TMe | null>(null);
  const watch = useRef<number | null>(null);

  const start = useCallback(() => {
    if (!window.isSecureContext) return setStatus('insecure');
    if (!('geolocation' in navigator)) return setStatus('unavailable');
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    setStatus((s) => (s === 'on' ? s : 'asking'));
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        setMe({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy });
        setStatus('on');
      },
      (e) => setStatus(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
  }, []);

  useEffect(() => {
    // Ask once when the screen opens; the browser remembers the driver's answer.
    const id = window.setTimeout(start, 0);
    return () => {
      window.clearTimeout(id);
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    };
  }, [start]);

  return { status, me, start };
};
