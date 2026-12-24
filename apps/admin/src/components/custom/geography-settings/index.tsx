'use client';

import { unwrap } from '@fitpack/api-client';
import { Badge, Button, Input, Table } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SGrid, SMuted, SStack } from '../catalog-layout';
import { CityLaunchChecklist } from '../city-launch-checklist';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';
import { geographyError, toCoordinate } from './data';
import type { TCityForm } from './types';
import { useGeography } from './use-geography';

const EMPTY_CITY: TCityForm = { name: '', slug: '', code: '', lat: '', lng: '' };

/**
 * Cities (spec §20.4 #9, ADR 014): a new city is launched here, as configuration, and goes live
 * only when its checklist passes.
 */
export const CitySettings = () => {
  const { cities, kitchens, city, setCityId, status, onSaved, canEdit } = useGeography();
  const [cityForm, setCityForm] = useState<TCityForm | null>(null);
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

  if (status) return status;
  return (
    <SStack>
      {canEdit && (
        <PageAction>
          <Button onClick={() => setCityForm(EMPTY_CITY)}>Novi grad</Button>
        </PageAction>
      )}
      {cityForm && (
        <FormModal
          title="Novi grad"
          description="Novi grad nije vidljiv kupcima dok ga ne pokrenete."
          onClose={() => setCityForm(null)}
          onSubmit={() => createCity.mutate(cityForm)}
          submitLabel="Dodaj grad"
          submitting={createCity.isPending}
          error={createCity.error && geographyError(createCity.error)}
        >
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
              onChange={(e) => setCityForm({ ...cityForm, code: e.target.value.toUpperCase() })}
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
        </FormModal>
      )}
      <Table caption="Gradovi">
        <thead>
          <tr>
            <th scope="col">Grad</th>
            <th scope="col">Oznaka</th>
            <th scope="col">Oblasti</th>
            <th scope="col">Kuhinje</th>
            <th scope="col">Stanje</th>
            <th scope="col">Uslovi</th>
          </tr>
        </thead>
        <tbody>
          {cities.map((c) => (
            <tr key={c.id} aria-current={c.id === city?.id ? 'true' : undefined}>
              <td>
                <strong>{c.name}</strong>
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
              <td>
                {c.id === city?.id ? (
                  <SMuted>Prikazani ispod</SMuted>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setCityId(c.id)}>
                    Prikaži
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {city && <CityLaunchChecklist key={city.id} city={city} onSaved={onSaved} />}
    </SStack>
  );
};
