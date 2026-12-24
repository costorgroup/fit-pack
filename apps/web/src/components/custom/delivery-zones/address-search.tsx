import { createApiClient, type TFoundAddress } from '@fitpack/api-client';
import { Button, Input } from '@fitpack/ui-web';
import { type FormEvent, useState } from 'react';
import { publicEnv } from '@/lib/public-env';
import { useText } from '../locale-provider';
import { TEXT } from './data';
import { SResults, SSearch } from './styles';

const api = createApiClient({ baseUrl: publicEnv.apiUrl });
const MIN_LENGTH = 3;

const addressLine = (a: TFoundAddress) => [a.street, a.houseNumber].filter(Boolean).join(' ');

/** Street and number typed by hand; the map jumps to the result. */
export const AddressSearch = ({
  citySlug,
  onPick,
}: {
  citySlug: string;
  onPick: (address: TFoundAddress) => void;
}) => {
  const text = useText(TEXT);
  const [query, setQuery] = useState('');
  const [isSearching, setSearching] = useState(false);
  const [found, setFound] = useState<TFoundAddress[] | 'error' | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (query.trim().length < MIN_LENGTH || isSearching) return;
    setSearching(true);
    const data = await api
      .GET('/v1/public/address-search', {
        params: { query: { city: citySlug, query: query.trim() } },
      })
      .then((r) => r.data)
      .catch(() => undefined);
    setFound(data ?? 'error');
    setSearching(false);
    if (data?.length === 1) onPick(data[0]!);
  };

  const list = Array.isArray(found) ? found : [];
  return (
    <SSearch role="search" onSubmit={submit}>
      <Input
        label={text.address}
        type="search"
        autoComplete="street-address"
        placeholder={text.example}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setFound(null);
        }}
      />
      <Button
        type="submit"
        loading={isSearching}
        loadingLabel={text.finding}
        disabled={query.trim().length < MIN_LENGTH}
      >
        {text.find}
      </Button>
      <div role="status">
        {found === 'error' && text.searchFailed}
        {Array.isArray(found) && found.length === 0 && text.notFound}
        {list.length === 1 &&
          `${text.found} ${addressLine(list[0]!)}. ${list[0]!.houseNumber ? '' : text.streetOnly}`}
        {list.length > 1 && (
          <>
            {text.pick}
            <SResults>
              {list.map((a) => (
                <li key={`${a.lat},${a.lng}`}>
                  <button type="button" onClick={() => onPick(a)}>
                    {addressLine(a)}
                    {(a.district ?? a.postalCode) && <small>{a.district ?? a.postalCode}</small>}
                  </button>
                </li>
              ))}
            </SResults>
          </>
        )}
      </div>
    </SSearch>
  );
};
