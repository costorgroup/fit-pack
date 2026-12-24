import { type TDeliveryZone, unwrap } from '@fitpack/api-client';
import { useTheme } from '@emotion/react';
import { Button } from '@fitpack/ui-native';
import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Polygon } from 'react-native-maps';
import { api } from '@/lib/api';
import { AddressSearch } from './address-search';
import { SContainer, SHint, SPin } from './styles';
import type { TLocationMapProps } from './types';

const DELTA = { latitudeDelta: 0.008, longitudeDelta: 0.008 };
/** About 25 km: the whole delivery area. */
const AREA_DELTA = { latitudeDelta: 0.23, longitudeDelta: 0.31 };
/** Zone with a surcharge: the same yellow as on the web, in both themes. */
const EXTRA_COLOR = '#EAB308';

type TRing = [number, number][];
const toPoints = (ring: TRing) => ring.map(([longitude, latitude]) => ({ latitude, longitude }));
/** Rings of each polygon: the outline, then its holes. */
const polygonsOf = (zone: TDeliveryZone) => {
  const geometry = zone.geometry as { type: string; coordinates: TRing[] | TRing[][] };
  return geometry.type === 'Polygon'
    ? [geometry.coordinates as TRing[]]
    : (geometry.coordinates as TRing[][]);
};

export const LocationMap = ({
  citySlug,
  initialCenter,
  isPlaced,
  onChange,
  onFound,
}: TLocationMapProps) => {
  const theme = useTheme();
  const zones = useQuery({
    queryKey: ['public', 'delivery-zones', citySlug],
    queryFn: () =>
      unwrap(api.GET('/v1/public/delivery-zones', { params: { query: { city: citySlug } } })),
    staleTime: 5 * 60_000,
  });
  const isExtraUsed = zones.data?.some((z) => Number(z.surcharge) > 0) ?? false;
  const map = useRef<MapView>(null);
  const [message, setMessage] = useState('Pomerite mapu tako da je pin tačno na ulazu u zgradu.');
  const [locating, setLocating] = useState(false);
  const fromDevice = useRef(false);

  const useMyLocation = async () => {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setMessage('Bez dozvole za lokaciju: pomerite mapu ručno.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      fromDevice.current = true;
      map.current?.animateToRegion(
        { latitude: position.coords.latitude, longitude: position.coords.longitude, ...DELTA },
        400,
      );
    } catch {
      setMessage('Lokacija nije dostupna. Pomerite mapu ručno.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <AddressSearch
        citySlug={citySlug}
        onPick={(address) => {
          map.current?.animateToRegion(
            { latitude: address.lat, longitude: address.lng, ...DELTA },
            400,
          );
          onFound(address);
        }}
      />
      <SContainer>
        <MapView
          ref={map}
          style={StyleSheet.absoluteFill}
          initialRegion={{ ...initialCenter, ...(isPlaced ? DELTA : AREA_DELTA) }}
          onRegionChangeComplete={(region) => {
            onChange(
              { latitude: region.latitude, longitude: region.longitude },
              fromDevice.current ? 'DEVICE_LOCATION' : 'USER_PINNED',
            );
            fromDevice.current = false;
          }}
          accessibilityLabel="Mapa za izbor lokacije"
        >
          {(zones.data ?? []).flatMap((zone, i) => {
            const color = Number(zone.surcharge) > 0 ? EXTRA_COLOR : theme.colors.accent.solid;
            return polygonsOf(zone).map(([outline, ...holes], j) => (
              <Polygon
                key={`${i}-${j}`}
                coordinates={toPoints(outline ?? [])}
                holes={holes.map(toPoints)}
                strokeColor={color}
                strokeWidth={2}
                fillColor={`${color}33`}
              />
            ));
          })}
        </MapView>
        <SPin pointerEvents="none" />
      </SContainer>
      <SHint>
        Zeleno – Zona A (0–5 km): Totalna pokrivenost (besplatna dostava).
        {isExtraUsed
          ? ' Žuto – Zona B (5–10 km): Delimična pokrivenost (blago skuplji paketi).'
          : ''}
      </SHint>
      <SHint accessibilityLiveRegion="polite">{message}</SHint>
      <Button
        label="Koristi moju lokaciju"
        variant="secondary"
        loading={locating}
        onPress={useMyLocation}
      />
    </View>
  );
};
