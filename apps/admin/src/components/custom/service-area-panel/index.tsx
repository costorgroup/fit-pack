'use client';

import { unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Select,
  Switch,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { AREA_STATUS, geographyError, sampleZone } from '../geography-settings/data';
import type { TServiceAreaPanelProps, TZoneForm } from './types';

type TAreaStatus = 'PLANNED' | 'ACTIVE' | 'PAUSED';

/** Service areas of a city and their delivery-zone polygons (GeoJSON, [lng, lat]). */
export const ServiceAreaPanel = ({
  city,
  kitchenNames,
  canEdit,
  onSaved,
}: TServiceAreaPanelProps) => {
  const [newArea, setNewArea] = useState('');
  const [zone, setZone] = useState<TZoneForm | null>(null);
  const createArea = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/geography/service-areas', {
          body: { cityId: city.id, name: newArea },
        }),
      ),
    onSuccess: (d) => {
      onSaved(d);
      setNewArea('');
    },
  });
  const setStatus = useMutation({
    mutationFn: (input: { id: string; name: string; status: TAreaStatus }) =>
      unwrap(
        api.PUT('/v1/admin/geography/service-areas/{id}', {
          params: { path: { id: input.id } },
          body: { name: input.name, status: input.status },
        }),
      ),
    onSuccess: onSaved,
  });
  const saveZone = useMutation({
    mutationFn: (form: TZoneForm) => {
      let geometry: Record<string, unknown>;
      try {
        geometry = JSON.parse(form.geometry) as Record<string, unknown>;
      } catch {
        throw new Error('GeoJSON nije ispravan JSON.');
      }
      const body = {
        name: form.name,
        geometry,
        priority: Number(form.priority),
        isActive: form.isActive,
      };
      return unwrap(
        form.id
          ? api.PUT('/v1/admin/geography/zones/{id}', { params: { path: { id: form.id } }, body })
          : api.POST('/v1/admin/geography/zones', {
              body: { ...body, serviceAreaId: form.serviceAreaId },
            }),
      );
    },
    onSuccess: (d) => {
      onSaved(d);
      setZone(null);
    },
  });
  const error = createArea.error ?? setStatus.error ?? saveZone.error;
  const lat = Number(city.centerLat);
  const lng = Number(city.centerLng);

  return (
    <Card as="section" padding="lg" aria-labelledby="areas-title">
      <SSectionHeader>
        <div>
          <SSectionTitle id="areas-title">Oblasti i zone dostave</SSectionTitle>
          <p>
            Adresa je u dostavi kada je unutar aktivne zone aktivne oblasti. Oblast se aktivira tek
            kada ima zonu i aktivnu kuhinju.
          </p>
        </div>
      </SSectionHeader>
      <SStack $gap={5}>
        {error && <Alert tone="danger">{geographyError(error)}</Alert>}
        {city.serviceAreas.length === 0 && <SMuted>Grad još nema oblasti dostave.</SMuted>}
        {city.serviceAreas.map((area) => (
          <SStack key={area.id} $gap={3}>
            <SRow>
              <strong>{area.name}</strong>
              <Badge tone={AREA_STATUS[area.status]?.tone ?? 'info'}>
                {AREA_STATUS[area.status]?.label ?? area.status}
              </Badge>
              <SMuted>
                Kuhinje:{' '}
                {area.kitchenIds.map((id) => kitchenNames.get(id) ?? '?').join(', ') || 'nijedna'}
              </SMuted>
            </SRow>
            {canEdit && (
              <SRow>
                <Select
                  label={`Status oblasti ${area.name}`}
                  value={area.status}
                  onChange={(e) =>
                    setStatus.mutate({
                      id: area.id,
                      name: area.name,
                      status: e.target.value as TAreaStatus,
                    })
                  }
                  options={Object.entries(AREA_STATUS).map(([value, s]) => ({
                    value,
                    label: s.label,
                  }))}
                />
              </SRow>
            )}
            <Table caption={`Zone oblasti ${area.name}`}>
              <thead>
                <tr>
                  <th scope="col">Zona</th>
                  <th scope="col">Prioritet</th>
                  <th scope="col">Stanje</th>
                  {canEdit && <th scope="col">Radnja</th>}
                </tr>
              </thead>
              <tbody>
                {area.zones.map((z) => (
                  <tr key={z.id}>
                    <td>{z.name}</td>
                    <td>{z.priority}</td>
                    <td>{z.isActive ? 'aktivna' : 'isključena'}</td>
                    {canEdit && (
                      <td>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setZone({
                              id: z.id,
                              serviceAreaId: area.id,
                              name: z.name,
                              priority: String(z.priority),
                              geometry: JSON.stringify(z.geometry, null, 2),
                              isActive: z.isActive,
                            })
                          }
                        >
                          Izmeni
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
                {area.zones.length === 0 && (
                  <tr>
                    <td colSpan={canEdit ? 4 : 3}>
                      <SMuted>Nema zona.</SMuted>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
            {canEdit && zone?.serviceAreaId !== area.id && (
              <SRow>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setZone({
                      id: null,
                      serviceAreaId: area.id,
                      name: '',
                      priority: '10',
                      geometry: sampleZone(lat, lng),
                      isActive: true,
                    })
                  }
                >
                  Nova zona
                </Button>
              </SRow>
            )}
            {zone?.serviceAreaId === area.id && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveZone.mutate(zone);
                }}
              >
                <SStack $gap={3}>
                  <SRow>
                    <Input
                      label="Naziv zone"
                      value={zone.name}
                      onChange={(e) => setZone({ ...zone, name: e.target.value })}
                      required
                    />
                    <Input
                      label="Prioritet"
                      inputMode="numeric"
                      value={zone.priority}
                      onChange={(e) => setZone({ ...zone, priority: e.target.value })}
                      hint="Manji broj ima prednost kod preklapanja."
                    />
                  </SRow>
                  <Textarea
                    label="Poligon (GeoJSON Polygon ili MultiPolygon)"
                    value={zone.geometry}
                    onChange={(e) => setZone({ ...zone, geometry: e.target.value })}
                    rows={10}
                    showCount={false}
                    hint="Koordinate su [geografska dužina, širina]. Nacrtajte zonu u alatu kao geojson.io i nalepite rezultat."
                    spellCheck={false}
                  />
                  <Switch
                    label="Zona je aktivna"
                    checked={zone.isActive}
                    onChange={(e) => setZone({ ...zone, isActive: e.target.checked })}
                  />
                  <SRow>
                    <Button type="submit" loading={saveZone.isPending}>
                      Sačuvaj zonu
                    </Button>
                    <Button variant="ghost" onClick={() => setZone(null)}>
                      Odustani
                    </Button>
                  </SRow>
                </SStack>
              </form>
            )}
          </SStack>
        ))}
        {canEdit && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createArea.mutate();
            }}
          >
            <SRow>
              <Input
                label="Nova oblast"
                value={newArea}
                onChange={(e) => setNewArea(e.target.value)}
                placeholder={`${city.name} — centar`}
                required
              />
              <Button type="submit" variant="secondary" loading={createArea.isPending}>
                Dodaj oblast
              </Button>
            </SRow>
          </form>
        )}
      </SStack>
    </Card>
  );
};
