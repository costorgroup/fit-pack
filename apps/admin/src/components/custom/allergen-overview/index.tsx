'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage } from '@/lib/catalog';
import { SMuted, SStack } from '../catalog-layout';

/** Regulated allergen list (reference data) with how many ingredients reference each. */
export const AllergenOverview = () => {
  const query = useQuery({
    queryKey: CATALOG_KEYS.allergens,
    queryFn: () => unwrap(api.GET('/v1/admin/allergens')),
  });
  if (query.isError) return <Alert tone="danger">{errorMessage(query.error)}</Alert>;
  return (
    <SStack>
      <Alert tone="warning" title="Pre puštanja u rad">
        Spisak prati 14 grupa iz EU 1169/2011 (Prilog II). Stručnjak za bezbednost hrane mora ga
        uskladiti sa važećim pravilnikom Republike Srbije. Zajednička kuhinja ne može garantovati
        odsustvo alergena.
      </Alert>
      <Table caption="Alergeni" aria-busy={query.isFetching}>
        <thead>
          <tr>
            <th scope="col">Alergen</th>
            <th scope="col">Opis</th>
            <th scope="col">Namirnice</th>
            <th scope="col">Propis</th>
          </tr>
        </thead>
        <tbody>
          {query.data?.map((a) => (
            <tr key={a.code}>
              <td>
                <strong>{a.label}</strong>
                <br />
                <SMuted>{a.code}</SMuted>
              </td>
              <td>{a.description ?? '—'}</td>
              <td>{a.ingredientCount}</td>
              <td>
                <SMuted>{a.regulatoryRef}</SMuted>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </SStack>
  );
};
