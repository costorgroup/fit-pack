import { createApiClient, type TFoundAddress, unwrap } from '@fitpack/api-client';
import { addressSuggestion } from '@fitpack/contracts';
import { Icon, SuggestInput } from '@fitpack/ui-web';
import { useState } from 'react';
import { publicEnv } from '@/lib/public-env';
import { useText } from '../locale-provider';
import { TEXT } from './data';

const api = createApiClient({ baseUrl: publicEnv.apiUrl });

/** Street and number with suggestions while typing; the map goes to the chosen one. */
export const AddressSearch = ({
  citySlug,
  onPick,
}: {
  citySlug: string;
  onPick: (address: TFoundAddress) => void;
}) => {
  const text = useText(TEXT);
  const [isStreetOnly, setStreetOnly] = useState(false);
  return (
    <SuggestInput
      label={text.address}
      placeholder={text.example}
      autoComplete="off"
      startAdornment={<Icon name="search" />}
      hint={isStreetOnly ? text.streetOnly : undefined}
      texts={{ searching: text.finding, empty: text.notFound, failed: text.searchFailed }}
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
