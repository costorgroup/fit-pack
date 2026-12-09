'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Card, Input, Switch } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { geographyError, toCoordinate } from '../geography-settings/data';
import { emptyKitchen, kitchenForm } from './data';
import { KitchenCard } from '../kitchen-card';
import type { TKitchenForm, TKitchenPanelProps } from './types';

/** Kitchens of a city with their daily capacity, served areas and safety approval. */
export const KitchenPanel = ({
  city,
  kitchens,
  canEdit,
  canApprove,
  onSaved,
}: TKitchenPanelProps) => {
  const [form, setForm] = useState<TKitchenForm | null>(null);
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
      setForm(null);
    },
  });

  return (
    <Card as="section" padding="lg" aria-labelledby="kitchens-title">
      <SSectionHeader>
        <div>
          <SSectionTitle id="kitchens-title">Kuhinje</SSectionTitle>
          <p>Nova kuhinja počinje kao neodobrena; bezbednost hrane je odobrava posebno.</p>
        </div>
        {canEdit && !form && (
          <Button
            variant="secondary"
            onClick={() => setForm(emptyKitchen(city.centerLat, city.centerLng))}
          >
            Nova kuhinja
          </Button>
        )}
      </SSectionHeader>
      <SStack $gap={5}>
        {save.error && <Alert tone="danger">{geographyError(save.error)}</Alert>}
        {form && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(form);
            }}
          >
            <SStack $gap={3}>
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
              <SRow>
                <Button type="submit" loading={save.isPending}>
                  Sačuvaj kuhinju
                </Button>
                <Button variant="ghost" onClick={() => setForm(null)}>
                  Odustani
                </Button>
              </SRow>
            </SStack>
          </form>
        )}
        {kitchens.length === 0 && <SMuted>Grad još nema kuhinju.</SMuted>}
        {kitchens.map((k) => (
          <KitchenCard
            // Remount after a save so the link and safety forms start from the stored values.
            key={`${k.id}-${k.safetyStatus}-${k.serviceAreas.map((l) => l.serviceAreaId + l.priority).join()}`}
            kitchen={k}
            city={city}
            canEdit={canEdit}
            canApprove={canApprove}
            onEdit={() => setForm(kitchenForm(k))}
            onSaved={onSaved}
          />
        ))}
      </SStack>
    </Card>
  );
};
