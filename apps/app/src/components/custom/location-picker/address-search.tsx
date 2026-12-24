'use client';

import { ApiError, type TFoundAddress, unwrap } from '@fitpack/api-client';
import { Button, Icon, Input } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SResults, SSearch } from './styles';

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
  const isBusy = search.error instanceof ApiError && search.error.status === 429;

  return (
    <SSearch role="search">
      <Input
        label="Ulica i broj"
        type="search"
        autoComplete="street-address"
        placeholder="npr. Kralja Petra 10"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          search.reset();
        }}
        // Enter searches; it must not submit the step around it.
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          submit();
        }}
      />
      <Button
        onClick={submit}
        loading={search.isPending}
        loadingLabel="Tražim…"
        disabled={text.trim().length < MIN_LENGTH}
        startIcon={<Icon name="search" />}
      >
        Pronađi
      </Button>
      <div role="status">
        {search.isError &&
          (isBusy
            ? 'Previše pretraga odjednom. Sačekajte minut ili pomerite mapu ručno.'
            : 'Pretraga trenutno nije dostupna. Pomerite mapu ručno.')}
        {search.isSuccess &&
          found.length === 0 &&
          'Nismo našli tu adresu u zoni dostave. Proverite naziv ulice ili pomerite mapu ručno.'}
        {found.length === 1 &&
          (found[0]!.houseNumber
            ? `Našli smo: ${addressLine(found[0]!)}. Proverite da li je pin na ulazu.`
            : `Našli smo ulicu ${found[0]!.street}, ali ne i broj. Pomerite pin do ulaza.`)}
        {found.length > 1 && (
          <>
            Izaberite adresu:
            <SResults>
              {found.map((a) => (
                <li key={`${a.lat},${a.lng}`}>
                  <button type="button" onClick={() => onPick(a)}>
                    <Icon name="mapPin" size={18} />
                    <span>
                      {addressLine(a)}
                      {(a.district ?? a.postalCode) && <small>{a.district ?? a.postalCode}</small>}
                    </span>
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
