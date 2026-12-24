import { createApiClient } from '@fitpack/api-client';
import { Button, ButtonLink, Icon } from '@fitpack/ui-web';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { publicEnv } from '@/lib/public-env';
import { routes } from '@/lib/routes';
import { useHref, useText } from '../locale-provider';
import { AddressSearch } from './address-search';
import { TEXT } from './data';
import { SCheck, SLegend, SMapBox, SPanel, SPin, SResult, SSwatch } from './styles';
import { hasSurcharge } from './surcharge';
import type { TLatLng, TZoneCheckProps } from './types';

const ZoneMap = dynamic(() => import('./map'), { ssr: false });
const api = createApiClient({ baseUrl: publicEnv.apiUrl });

/** `extra`: we deliver, for a higher price. */
type TResult = 'checking' | 'yes' | 'extra' | 'no' | 'error';

/** Move the map under the pin (or use the device's location) and see at once if we deliver there. */
export const ZoneCheck = ({ city, zones, registerUrl }: TZoneCheckProps) => {
  const text = useText(TEXT);
  const href = useHref();
  const [point, setPoint] = useState<TLatLng>({ lat: city.centerLat, lng: city.centerLng });
  const [result, setResult] = useState<TResult>('checking');
  const [flyTo, setFlyTo] = useState<TLatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    // One question per stop of the map, not one per nudge.
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.GET('/v1/public/serviceability', {
          params: { query: { lat: point.lat, lng: point.lng } },
        });
        if (!current) return;
        if (!data) setResult('error');
        else if (!data.serviceable) setResult('no');
        else if (data.surcharge && hasSurcharge({ surcharge: data.surcharge })) setResult('extra');
        else setResult('yes');
      } catch {
        if (current) setResult('error');
      }
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [point]);

  const isExtraUsed = zones.some(hasSurcharge);

  const locate = () => {
    setGeoError(null);
    if (!('geolocation' in navigator)) {
      setGeoError(text.noGeolocation);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFlyTo({ lat: coords.latitude, lng: coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoError(text.locationFailed);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <SCheck aria-labelledby="zone-check">
      <SPanel>
        <h2 id="zone-check">{text.question}</h2>
        <p>{text.hint}</p>
        <AddressSearch
          citySlug={city.slug}
          onPick={({ lat, lng }) => {
            setGeoError(null);
            setFlyTo({ lat, lng });
          }}
        />
        <SLegend>
          <li>
            <SSwatch $extra={false} aria-hidden="true" />
            {text.included}
          </li>
          {isExtraUsed && (
            <li>
              <SSwatch $extra aria-hidden="true" />
              {text.extra}
            </li>
          )}
        </SLegend>
        <Button
          variant="secondary"
          onClick={locate}
          loading={locating}
          loadingLabel={text.locating}
        >
          {text.locate}
        </Button>
        {geoError && <p role="alert">{geoError}</p>}
        <SResult role="status" data-result={result}>
          {result === 'checking' && text.checking}
          {result === 'yes' && (
            <>
              <Icon name="check" /> {text.yes}
            </>
          )}
          {result === 'extra' && (
            <>
              <Icon name="check" /> {text.yesExtra}
            </>
          )}
          {result === 'no' && (
            <>
              <Icon name="close" /> {text.no}
            </>
          )}
          {result === 'error' && text.error}
        </SResult>
        {(result === 'yes' || result === 'extra') && registerUrl && (
          <ButtonLink href={registerUrl}>{text.account}</ButtonLink>
        )}
        {result === 'no' && (
          <ButtonLink href={href(routes.contact)} variant="outline">
            {text.tellUs}
          </ButtonLink>
        )}
      </SPanel>
      <SMapBox role="group" aria-label={text.map}>
        <ZoneMap
          center={{ lat: city.centerLat, lng: city.centerLng }}
          zones={zones}
          flyTo={flyTo}
          onMove={(next) => {
            setResult('checking');
            setPoint(next);
          }}
        />
        <SPin aria-hidden="true" />
      </SMapBox>
    </SCheck>
  );
};
