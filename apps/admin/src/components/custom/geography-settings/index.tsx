'use client';

import { type TGeographyOverview, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { CityLaunchChecklist } from '../city-launch-checklist';
import { KitchenPanel } from '../kitchen-panel';
import { ServiceAreaPanel } from '../service-area-panel';
import { GEOGRAPHY_QUERY_KEY, geographyError, toCoordinate } from './data';
import { SColumns } from './styles';
import type { TCityForm } from './types';

const EMPTY_CITY: TCityForm = { name: '', slug: '', code: '', lat: '', lng: '' };

/**
 * Cities, service areas, zones and kitchens (spec §20.4 #9, ADR 014): a new city is launched
 * here, as configuration, and goes live only when its checklist passes.
 */
export const GeographySettings = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const geo = useQuery({
    queryKey: GEOGRAPHY_QUERY_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/geography')),
  });
  const [cityId, setCityId] = useState<string | null>(null);
  const [cityForm, setCityForm] = useState<TCityForm | null>(null);
  const onSaved = (d: TGeographyOverview) => {
    queryClient.setQueryData(GEOGRAPHY_QUERY_KEY, d);
    void queryClient.invalidateQueries({ queryKey: ['admin', 'city-launch'] });
    void queryClient.invalidateQueries({ queryKey: PLAN_KEYS.kitchens });
  };
  const createCity = useMutation({
    mutationFn: (f: TCityForm) =>
      unwrap(
        api.POST('/v1/admin/cities', {
          body: {
            name: f.name,
            slug: f.slug,
            code: f.code,
            centerLat: toCoordinate(f.lat),
            centerLng: toCoordinate(f.lng),
          },
        }),
      ),
    onSuccess: (d, f) => {
      onSaved(d);
      setCityForm(null);
      setCityId(d.cities.find((c) => c.slug === f.slug)?.id ?? null);
    },
  });

  if (geo.isPending) return <Skeleton height={320} />;
  if (geo.error) return <Alert tone="danger">{geographyError(geo.error)}</Alert>;
  const { cities, kitchens } = geo.data;
  const city = cities.find((c) => c.id === cityId) ?? cities[0] ?? null;
  const cityKitchens = kitchens.filter((k) => k.cityId === city?.id);
  const kitchenNames = new Map(kitchens.map((k) => [k.id, k.name]));
  const canEdit = can('settings.geography');

  return (
    <SStack>
      <Card as="section" padding="lg" aria-labelledby="cities-title">
        <SSectionHeader>
          <div>
            <SSectionTitle id="cities-title">Gradovi</SSectionTitle>
            <p>Grad, njegove oblasti, kuhinje, cenovnik i termini — bez izmena koda.</p>
          </div>
          {canEdit && !cityForm && (
            <Button variant="secondary" onClick={() => setCityForm(EMPTY_CITY)}>
              Novi grad
            </Button>
          )}
        </SSectionHeader>
        <SStack $gap={4}>
          <Table caption="Gradovi">
            <thead>
              <tr>
                <th scope="col">Grad</th>
                <th scope="col">Oznaka</th>
                <th scope="col">Oblasti</th>
                <th scope="col">Kuhinje</th>
                <th scope="col">Stanje</th>
              </tr>
            </thead>
            <tbody>
              {cities.map((c) => (
                <tr key={c.id} aria-current={c.id === city?.id ? 'true' : undefined}>
                  <td>
                    {c.id === city?.id ? (
                      <strong>{c.name}</strong>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setCityId(c.id)}>
                        {c.name}
                      </Button>
                    )}
                  </td>
                  <td>
                    {c.code} · <SMuted>{c.slug}</SMuted>
                  </td>
                  <td>{c.serviceAreas.length}</td>
                  <td>{kitchens.filter((k) => k.cityId === c.id).length}</td>
                  <td>
                    <Badge tone={c.isActive ? 'success' : 'info'}>
                      {c.isActive ? 'Vidljiv kupcima' : 'U pripremi'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {createCity.error && <Alert tone="danger">{geographyError(createCity.error)}</Alert>}
          {cityForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createCity.mutate(cityForm);
              }}
            >
              <SStack $gap={3}>
                <SGrid $min={180}>
                  <Input
                    label="Naziv"
                    value={cityForm.name}
                    onChange={(e) => setCityForm({ ...cityForm, name: e.target.value })}
                    placeholder="Kraljevo"
                    required
                  />
                  <Input
                    label="Adresa na sajtu (slug)"
                    value={cityForm.slug}
                    onChange={(e) => setCityForm({ ...cityForm, slug: e.target.value })}
                    placeholder="kraljevo"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    required
                  />
                  <Input
                    label="Oznaka"
                    value={cityForm.code}
                    onChange={(e) =>
                      setCityForm({ ...cityForm, code: e.target.value.toUpperCase() })
                    }
                    placeholder="KV"
                    pattern="[A-Z]{2,8}"
                    required
                  />
                  <Input
                    label="Centar — širina"
                    inputMode="decimal"
                    value={cityForm.lat}
                    onChange={(e) => setCityForm({ ...cityForm, lat: e.target.value })}
                    placeholder="43.7258"
                    required
                  />
                  <Input
                    label="Centar — dužina"
                    inputMode="decimal"
                    value={cityForm.lng}
                    onChange={(e) => setCityForm({ ...cityForm, lng: e.target.value })}
                    placeholder="20.6894"
                    required
                  />
                </SGrid>
                <SMuted>Novi grad nije vidljiv kupcima dok ga ne pokrenete.</SMuted>
                <SRow>
                  <Button type="submit" loading={createCity.isPending}>
                    Dodaj grad
                  </Button>
                  <Button variant="ghost" onClick={() => setCityForm(null)}>
                    Odustani
                  </Button>
                </SRow>
              </SStack>
            </form>
          )}
        </SStack>
      </Card>
      {city && (
        <>
          <CityLaunchChecklist key={city.id} city={city} onSaved={onSaved} />
          <SColumns>
            <ServiceAreaPanel
              city={city}
              kitchenNames={kitchenNames}
              canEdit={canEdit}
              onSaved={onSaved}
            />
            <KitchenPanel
              city={city}
              kitchens={cityKitchens}
              canEdit={canEdit}
              canApprove={can('allergens.review')}
              onSaved={onSaved}
            />
          </SColumns>
        </>
      )}
    </SStack>
  );
};
