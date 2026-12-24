'use client';

import { type TAdminServiceArea, unwrap } from '@fitpack/api-client';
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
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { AREA_STATUS, geographyError, sampleZone } from '../geography-settings/data';
import type { TOnGeographySaved } from '../geography-settings/types';
import { useGeography } from '../geography-settings/use-geography';
import { PageAction } from '../page-action';
import type { TAreaForm, TZoneForm } from './types';

type TAreaStatus = 'PLANNED' | 'ACTIVE' | 'PAUSED';
type TFormProps<T> = { initial: T; onSaved: TOnGeographySaved; onClose: () => void };

const AreaForm = ({ initial, onSaved, onClose }: TFormProps<TAreaForm>) => {
  const [form, setForm] = useState(initial);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        form.id
          ? api.PUT('/v1/admin/geography/service-areas/{id}', {
              params: { path: { id: form.id } },
              body: { name: form.name, status: form.status as TAreaStatus },
            })
          : api.POST('/v1/admin/geography/service-areas', {
              body: { cityId: form.cityId, name: form.name },
            }),
      ),
    onSuccess: (d) => {
      onSaved(d);
      onClose();
    },
  });
  return (
    <FormModal
      title={form.id ? `Oblast „${initial.name}“` : 'Nova oblast'}
      description="Oblast se aktivira tek kada ima zonu i aktivnu kuhinju."
      size="md"
      onClose={onClose}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      error={save.error && geographyError(save.error)}
    >
      <Input
        label="Naziv"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        required
      />
      {form.id && (
        <Select
          label="Status"
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
          options={Object.entries(AREA_STATUS).map(([value, s]) => ({ value, label: s.label }))}
        />
      )}
    </FormModal>
  );
};

const ZoneForm = ({ initial, onSaved, onClose }: TFormProps<TZoneForm>) => {
  const [zone, setZone] = useState(initial);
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
      onClose();
    },
  });
  return (
    <FormModal
      title={zone.id ? `Zona „${initial.name}“` : 'Nova zona'}
      onClose={onClose}
      onSubmit={() => saveZone.mutate(zone)}
      submitLabel="Sačuvaj zonu"
      submitting={saveZone.isPending}
      error={saveZone.error && geographyError(saveZone.error)}
    >
      <SGrid $min={200}>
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
      </SGrid>
      <Textarea
        label="Poligon (GeoJSON Polygon ili MultiPolygon)"
        value={zone.geometry}
        onChange={(e) => setZone({ ...zone, geometry: e.target.value })}
        rows={8}
        showCount={false}
        hint="Koordinate su [geografska dužina, širina]. Nacrtajte zonu u alatu kao geojson.io i nalepite rezultat."
        spellCheck={false}
      />
      <Switch
        label="Zona je aktivna"
        checked={zone.isActive}
        onChange={(e) => setZone({ ...zone, isActive: e.target.checked })}
      />
    </FormModal>
  );
};

/** Service areas of a city and their delivery-zone polygons (GeoJSON, [lng, lat]). */
export const ZoneSettings = () => {
  const { city, kitchens, cityPicker, status, onSaved, canEdit } = useGeography();
  const [area, setArea] = useState<TAreaForm | null>(null);
  const [zone, setZone] = useState<TZoneForm | null>(null);
  const kitchenNames = new Map(kitchens.map((k) => [k.id, k.name]));
  if (status) return status;
  if (!city) return <Alert tone="info">Prvo dodajte grad.</Alert>;
  const newZone = (a: TAdminServiceArea) =>
    setZone({
      id: null,
      serviceAreaId: a.id,
      name: '',
      priority: '10',
      geometry: sampleZone(Number(city.centerLat), Number(city.centerLng)),
      isActive: true,
    });
  return (
    <SStack>
      {canEdit && (
        <PageAction>
          <Button
            onClick={() =>
              setArea({ id: null, cityId: city.id, name: `${city.name} — `, status: 'PLANNED' })
            }
          >
            Nova oblast
          </Button>
        </PageAction>
      )}
      {cityPicker}
      {area && <AreaForm initial={area} onSaved={onSaved} onClose={() => setArea(null)} />}
      {zone && <ZoneForm initial={zone} onSaved={onSaved} onClose={() => setZone(null)} />}
      {city.serviceAreas.length === 0 && <SMuted>Grad još nema oblasti dostave.</SMuted>}
      {city.serviceAreas.map((area) => (
        <Card key={area.id} as="section" padding="lg" aria-label={area.name}>
          <SSectionHeader>
            <div>
              <SRow>
                <SSectionTitle>{area.name}</SSectionTitle>
                <Badge tone={AREA_STATUS[area.status]?.tone ?? 'info'}>
                  {AREA_STATUS[area.status]?.label ?? area.status}
                </Badge>
              </SRow>
              <p>
                Kuhinje:{' '}
                {area.kitchenIds.map((id) => kitchenNames.get(id) ?? '?').join(', ') || 'nijedna'}
              </p>
            </div>
            {canEdit && (
              <SRow>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setArea({
                      id: area.id,
                      cityId: city.id,
                      name: area.name,
                      status: area.status,
                    })
                  }
                >
                  Izmeni oblast
                </Button>
                <Button size="sm" variant="secondary" onClick={() => newZone(area)}>
                  Nova zona
                </Button>
              </SRow>
            )}
          </SSectionHeader>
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
        </Card>
      ))}
    </SStack>
  );
};
