'use client';

import { type TFoundAddress, unwrap } from '@fitpack/api-client';
import { addressSuggestion } from '@fitpack/contracts';
import { Icon, SuggestInput } from '@fitpack/ui-web';
import { useState } from 'react';
import { api } from '@/lib/api';

/** Street and number with suggestions while typing; the map goes to the chosen one. */
export const AddressSearch = ({
  citySlug,
  onPick,
}: {
  citySlug: string;
  onPick: (address: TFoundAddress) => void;
}) => {
  const [isStreetOnly, setStreetOnly] = useState(false);
  return (
    <SuggestInput
      label="Ulica i broj"
      placeholder="Počnite da kucate, npr. Kralja Petra 10"
      autoComplete="off"
      startAdornment={<Icon name="search" />}
      hint={isStreetOnly ? 'Dopišite kućni broj ili pomerite pin do ulaza.' : undefined}
      texts={{
        searching: 'Tražimo adrese…',
        empty: 'Nismo našli tu adresu Proverite naziv ili pomerite mapu.',
        failed: 'Pretraga trenutno nije dostupna. Pomerite mapu ručno.',
      }}
      search={async (query, signal) =>
        (
          await unwrap(
            api.GET('/v1/public/address-search', {
              params: { query: { city: citySlug, query } },
              signal,
            }),
          )
        ).map(addressSuggestion)
      }
      // A street without a number is ready for the number to be typed after it.
      textOf={(s) => (s.address.houseNumber ? s.label : `${s.label} `)}
      onSelect={({ address }) => {
        setStreetOnly(!address.houseNumber);
        onPick(address);
      }}
    />
  );
};
