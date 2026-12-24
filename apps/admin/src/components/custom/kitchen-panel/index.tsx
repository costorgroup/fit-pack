'use client';

import { type TAdminCity, type TAdminKitchen, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Checkbox, Input, Select, Switch, Table } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { geographyError, SAFETY_STATUS, toCoordinate } from '../geography-settings/data';
import type { TOnGeographySaved } from '../geography-settings/types';
import { useGeography } from '../geography-settings/use-geography';
import { PageAction } from '../page-action';
import { emptyKitchen, kitchenForm } from './data';
import type { TKitchenForm } from './types';

type TSafety = 'NOT_APPROVED' | 'UNDER_REVIEW' | 'APPROVED' | 'SUSPENDED';
type TDialogProps = {
  kitchen: TAdminKitchen;
  city: TAdminCity;
  onSaved: TOnGeographySaved;
  onClose: () => void;
};

const KitchenForm = ({
  initial,
  city,
  onSaved,
  onClose,
}: Omit<TDialogProps, 'kitchen'> & { initial: TKitchenForm }) => {
  const [form, setForm] = useState(initial);
  const save = useMutation({
    mutationFn: (f: TKitchenForm) => {
      const body = {
        name: f.name,
        addressLine: f.addressLine,
        lat: toCoordinate(f.lat),
        lng: toCoordinate(f.lng),
        isActive: f.isActive,
        dailyCapacityPortions: f.capacity.trim() === '' ? null : Number(f.capacity),
      };
      return unwrap(
        f.id
          ? api.PUT('/v1/admin/geography/kitchens/{id}', { params: { path: { id: f.id } }, body })
          : api.POST('/v1/admin/geography/kitchens', { body: { ...body, cityId: city.id } }),
      );
    },
    onSuccess: (d) => {
      onSaved(d);
      onClose();
    },
  });

  return (
    <FormModal
      title={form.id ? initial.name : 'Nova kuhinja'}
      description={
        form.id ? undefined : 'Počinje kao neodobrena; bezbednost hrane je odobrava posebno.'
      }
      onClose={onClose}
      onSubmit={() => save.mutate(form)}
      submitLabel="Sačuvaj kuhinju"
      submitting={save.isPending}
      error={save.error && geographyError(save.error)}
    >
      <SGrid $min={200}>
        <Input
          label="Naziv"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <Input
          label="Adresa"
          value={form.addressLine}
          onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
          required
        />
        <Input
          label="Geografska širina"
          inputMode="decimal"
          value={form.lat}
          onChange={(e) => setForm({ ...form, lat: e.target.value })}
          required
        />
        <Input
          label="Geografska dužina"
          inputMode="decimal"
          value={form.lng}
          onChange={(e) => setForm({ ...form, lng: e.target.value })}
          required
        />
        <Input
          label="Kapacitet (obroka dnevno)"
          inputMode="numeric"
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })}
          hint="Prazno = bez ograničenja."
        />
      </SGrid>
      <Switch
        label="Kuhinja je aktivna"
        checked={form.isActive}
        onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
      />
    </FormModal>
  );
};

/** Areas the kitchen serves, in priority order. */
const AreasForm = ({ kitchen, city, onSaved, onClose }: TDialogProps) => {
  const [links, setLinks] = useState(() =>
    Object.fromEntries(kitchen.serviceAreas.map((l) => [l.serviceAreaId, String(l.priority)])),
  );
  const saveLinks = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/geography/kitchens/{id}/service-areas', {
          params: { path: { id: kitchen.id } },
          body: {
            links: Object.entries(links).map(([serviceAreaId, priority]) => ({
              serviceAreaId,
              priority: Number(priority) || 10,
            })),
          },
        }),
      ),
    onSuccess: (d) => {
      onSaved(d);
      onClose();
    },
  });
  return (
    <FormModal
      title="Oblasti koje kuhinja služi"
      description="Nova porudžbina ide prvoj kuhinji (manji prioritet) koja ima mesta za sve dane plana."
      size="md"
      onClose={onClose}
      onSubmit={() => saveLinks.mutate()}
      submitting={saveLinks.isPending}
      error={saveLinks.error && geographyError(saveLinks.error)}
    >
      {city.serviceAreas.map((a) => (
        <SRow key={a.id}>
          <Checkbox
            label={a.name}
            checked={a.id in links}
            onChange={(e) => {
              const next = { ...links };
              if (e.target.checked) next[a.id] = '10';
              else delete next[a.id];
              setLinks(next);
            }}
          />
          {a.id in links && (
            <Input
              label={`Prioritet za ${a.name}`}
              inputMode="numeric"
              value={links[a.id]}
              onChange={(e) => setLinks({ ...links, [a.id]: e.target.value })}
            />
          )}
        </SRow>
      ))}
    </FormModal>
  );
};

const SafetyForm = ({ kitchen, onSaved, onClose }: Omit<TDialogProps, 'city'>) => {
  const [safety, setSafety] = useState({ status: kitchen.safetyStatus as TSafety, reason: '' });
  const saveSafety = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/geography/kitchens/{id}/safety-status', {
          params: { path: { id: kitchen.id } },
          body: safety,
        }),
      ),
    onSuccess: (d) => {
      onSaved(d);
      onClose();
    },
  });
  return (
    <FormModal
      title="Bezbednosni status"
      description={kitchen.name}
      size="md"
      onClose={onClose}
      onSubmit={() => saveSafety.mutate()}
      submitting={saveSafety.isPending}
      error={saveSafety.error && geographyError(saveSafety.error)}
    >
      <Select
        label="Bezbednosni status"
        value={safety.status}
        onChange={(e) => setSafety({ ...safety, status: e.target.value as TSafety })}
        options={Object.entries(SAFETY_STATUS).map(([value, s]) => ({
          value,
          label: s.label,
        }))}
      />
      <Input
        label="Osnov (inspekcija, HACCP)"
        value={safety.reason}
        onChange={(e) => setSafety({ ...safety, reason: e.target.value })}
        required
        minLength={3}
      />
    </FormModal>
  );
};

/** Kitchens of a city with their daily capacity, served areas and safety approval. */
export const KitchenSettings = () => {
  const { city, kitchens, cityPicker, status, onSaved, canEdit, canApprove } = useGeography();
  const [form, setForm] = useState<TKitchenForm | null>(null);
  const [areasOf, setAreasOf] = useState<TAdminKitchen | null>(null);
  const [safetyOf, setSafetyOf] = useState<TAdminKitchen | null>(null);
  if (status) return status;
  if (!city) return <Alert tone="info">Prvo dodajte grad.</Alert>;
  const areaNames = new Map(city.serviceAreas.map((a) => [a.id, a.name]));
  const rows = kitchens.filter((k) => k.cityId === city.id);
  return (
    <SStack>
      {canEdit && (
        <PageAction>
          <Button onClick={() => setForm(emptyKitchen(city.centerLat, city.centerLng))}>
            Nova kuhinja
          </Button>
        </PageAction>
      )}
      {cityPicker}
      {form && (
        <KitchenForm initial={form} city={city} onSaved={onSaved} onClose={() => setForm(null)} />
      )}
      {areasOf && (
        <AreasForm
          kitchen={areasOf}
          city={city}
          onSaved={onSaved}
          onClose={() => setAreasOf(null)}
        />
      )}
      {safetyOf && (
        <SafetyForm kitchen={safetyOf} onSaved={onSaved} onClose={() => setSafetyOf(null)} />
      )}
      <Table caption="Kuhinje">
        <thead>
          <tr>
            <th scope="col">Kuhinja</th>
            <th scope="col">Obroka dnevno</th>
            <th scope="col">Služi oblasti</th>
            <th scope="col">Bezbednost hrane</th>
            <th scope="col">Radnje</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((k) => (
            <tr key={k.id}>
              <th scope="row">
                {k.name} {!k.isActive && <Badge tone="warning">Neaktivna</Badge>}
                <br />
                <SMuted>{k.addressLine}</SMuted>
              </th>
              <td>{k.dailyCapacityPortions ?? 'bez ograničenja'}</td>
              <td>
                {k.serviceAreas.map((l) => areaNames.get(l.serviceAreaId) ?? '?').join(', ') || '—'}
              </td>
              <td>
                <Badge tone={SAFETY_STATUS[k.safetyStatus]?.tone ?? 'info'}>
                  {SAFETY_STATUS[k.safetyStatus]?.label ?? k.safetyStatus}
                </Badge>
              </td>
              <td>
                <SRow>
                  {canEdit && (
                    <Button size="sm" variant="outline" onClick={() => setForm(kitchenForm(k))}>
                      Izmeni
                    </Button>
                  )}
                  {canEdit && city.serviceAreas.length > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => setAreasOf(k)}>
                      Oblasti
                    </Button>
                  )}
                  {canApprove && (
                    <Button size="sm" variant="ghost" onClick={() => setSafetyOf(k)}>
                      Bezbednost
                    </Button>
                  )}
                </SRow>
              </td>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5}>
                <SMuted>Grad još nema kuhinju.</SMuted>
              </td>
            </tr>
          )}
        </tbody>
      </Table>
    </SStack>
  );
};
