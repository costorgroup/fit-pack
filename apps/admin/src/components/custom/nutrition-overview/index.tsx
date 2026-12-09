'use client';

import type { Route } from 'next';
import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { CATALOG_KEYS, errorMessage } from '@/lib/catalog';
import { SMuted, SRowLink, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

/** Nutrient definitions (declaration order/rounding) and ingredients still missing data. */
export const NutritionOverview = () => {
  const nutrients = useQuery({
    queryKey: CATALOG_KEYS.nutrients,
    queryFn: () => unwrap(api.GET('/v1/admin/nutrients')),
  });
  const ingredients = useQuery({
    queryKey: [...CATALOG_KEYS.ingredients, 'all-for-nutrition'],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/ingredients', {
          params: { query: { page: 1, pageSize: 100, active: 'true' } },
        }),
      ),
  });
  const missing = ingredients.data?.items.filter((i) => !i.hasNutrition) ?? [];
  if (nutrients.isError) return <Alert tone="danger">{errorMessage(nutrients.error)}</Alert>;
  return (
    <SStack>
      <Alert tone="info" title="Procene, ne laboratorijski rezultati">
        Vrednosti iz opštih baza su procene. Kupcima se objavljuju samo odobrene vrednosti, sa
        izvorom i oznakom procene.
      </Alert>
      <div>
        <SSectionHeader>
          <SSectionTitle>Namirnice bez nutritivnih podataka</SSectionTitle>
          <Badge tone={missing.length ? 'warning' : 'success'}>{missing.length}</Badge>
        </SSectionHeader>
        {missing.length === 0 ? (
          <SMuted>Sve aktivne namirnice imaju unete podatke.</SMuted>
        ) : (
          <Table caption="Namirnice bez nutritivnih podataka">
            <thead>
              <tr>
                <th scope="col">Namirnica</th>
                <th scope="col">Šifra</th>
              </tr>
            </thead>
            <tbody>
              {missing.map((i) => (
                <tr key={i.id}>
                  <td>
                    <SRowLink href={`/ingredients/${i.id}` as Route}>{i.name}</SRowLink>
                  </td>
                  <td>{i.sku}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
      <Table caption="Nutrijenti u deklaraciji" showCaption>
        <thead>
          <tr>
            <th scope="col">Nutrijent</th>
            <th scope="col">Jedinica</th>
            <th scope="col">Zaokruživanje</th>
          </tr>
        </thead>
        <tbody>
          {nutrients.data?.map((n) => (
            <tr key={n.code}>
              <td>{n.label}</td>
              <td>{n.unit}</td>
              <td>{n.decimals === 0 ? 'ceo broj' : `${n.decimals} decimala`}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </SStack>
  );
};
