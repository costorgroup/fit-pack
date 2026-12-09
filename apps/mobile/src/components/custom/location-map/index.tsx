import { Button } from '@fitpack/ui-native';
import * as Location from 'expo-location';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';
import { SContainer, SHint, SPin } from './styles';
import type { TLocationMapProps } from './types';

const DELTA = { latitudeDelta: 0.008, longitudeDelta: 0.008 };

export const LocationMap = ({ initialCenter, onChange }: TLocationMapProps) => {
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
      <SContainer>
        <MapView
          ref={map}
          style={StyleSheet.absoluteFill}
          initialRegion={{ ...initialCenter, ...DELTA }}
          onRegionChangeComplete={(region) => {
            onChange(
              { latitude: region.latitude, longitude: region.longitude },
              fromDevice.current ? 'DEVICE_LOCATION' : 'USER_PINNED',
            );
            fromDevice.current = false;
          }}
          accessibilityLabel="Mapa za izbor lokacije"
        />
        <SPin pointerEvents="none" />
      </SContainer>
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
