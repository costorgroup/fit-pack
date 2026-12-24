import styled from '@emotion/native';
import { type TFoundAddress, unwrap } from '@fitpack/api-client';
import { Button, Input } from '@fitpack/ui-native';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { SHint } from './styles';

const MIN_LENGTH = 3;
const SGap = styled.View(({ theme }) => ({ gap: theme.spacingNumber[2] }));
const addressLine = (a: TFoundAddress) => [a.street, a.houseNumber].filter(Boolean).join(' ');

/** Street and number typed by hand; the map jumps to the result. */
export const AddressSearch = ({
  citySlug,
  onPick,
}: {
  citySlug: string;
  onPick: (address: TFoundAddress) => void;
}) => {
  const [text, setText] = useState('');
  const search = useMutation({
    mutationFn: (query: string) =>
      unwrap(
        api.GET('/v1/public/address-search', { params: { query: { city: citySlug, query } } }),
      ),
    onSuccess: (found) => {
      if (found.length === 1) onPick(found[0]!);
    },
  });
  const submit = () => {
    const query = text.trim();
    if (query.length >= MIN_LENGTH && !search.isPending) search.mutate(query);
  };
  const found = search.data ?? [];
  const only = found.length === 1 ? found[0]! : null;
  const message = search.isError
    ? 'Pretraga trenutno nije dostupna. Pomerite mapu ručno.'
    : search.isSuccess && found.length === 0
      ? 'Nismo našli tu adresu u zoni dostave. Proverite naziv ulice ili pomerite mapu.'
      : only
        ? only.houseNumber
          ? `Našli smo: ${addressLine(only)}. Proverite da li je pin na ulazu.`
          : `Našli smo ulicu ${only.street}, ali ne i broj. Pomerite pin do ulaza.`
        : found.length > 1
          ? 'Izaberite adresu:'
          : null;

  return (
    <SGap>
      <Input
        label="Ulica i broj"
        placeholder="npr. Kralja Petra 10"
        autoComplete="street-address"
        returnKeyType="search"
        value={text}
        onChangeText={(value) => {
          setText(value);
          search.reset();
        }}
        onSubmitEditing={submit}
      />
      <Button
        label="Pronađi na mapi"
        loading={search.isPending}
        disabled={text.trim().length < MIN_LENGTH}
        onPress={submit}
      />
      <View accessibilityLiveRegion="polite">{message ? <SHint>{message}</SHint> : null}</View>
      {found.length > 1
        ? found.map((a) => (
            <Button
              key={`${a.lat},${a.lng}`}
              label={[addressLine(a), a.district ?? a.postalCode].filter(Boolean).join(' · ')}
              variant="outline"
              onPress={() => onPick(a)}
            />
          ))
        : null}
    </SGap>
  );
};
