'use client';

import {
  type TAllergenControl,
  type TKitchenSafety,
  type TRecipeValidation,
  unwrap,
} from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Select, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatDate, MEAL_LABELS } from '@/lib/catalog';
import { CONTROL_LABELS, CONTROL_TONES, modeShort, PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';

type TControl = keyof typeof CONTROL_LABELS;

const ControlRow = ({
  kitchenId,
  row,
  canEdit,
  onSaved,
}: {
  kitchenId: string;
  row: TAllergenControl;
  canEdit: boolean;
  onSaved: (s: TKitchenSafety) => void;
}) => {
  const [editing, setEditing] = useState(false);
  const [control, setControl] = useState<TControl | ''>(row.control ?? '');
  const [evidence, setEvidence] = useState(row.evidence ?? '');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/kitchens/{id}/allergen-controls', {
          params: { path: { id: kitchenId } },
          body: { allergenCode: row.allergenCode, control: control as TControl, evidence },
        }),
      ),
    onSuccess: (s) => {
      setEditing(false);
      onSaved(s);
    },
  });
  return (
    <tr>
      <th scope="row">{row.allergenLabel}</th>
      <td>
        {editing ? (
          <Select
            label="Kontrola"
            value={control}
            placeholder="Izaberite"
            onChange={(e) => setControl(e.target.value as TControl)}
            options={Object.entries(CONTROL_LABELS).map(([value, label]) => ({ value, label }))}
          />
        ) : row.control ? (
          <Badge tone={CONTROL_TONES[row.control]}>{CONTROL_LABELS[row.control]}</Badge>
        ) : (
          <Badge tone="warning">Nepoznato — ručna provera</Badge>
        )}
      </td>
      <td>
        {editing ? (
          <Input
            label="Dokaz / procedura"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            error={save.isError ? errorMessage(save.error) : undefined}
          />
        ) : (
          <SMuted>
            {row.evidence ?? '—'}
            {row.reviewedAt ? ` · ${formatDate(row.reviewedAt)}` : ''}
          </SMuted>
        )}
      </td>
      <td>
        {canEdit &&
          (editing ? (
            <SRow>
              <Button
                onClick={() => save.mutate()}
                loading={save.isPending}
                disabled={!control || evidence.trim().length < 3}
              >
                Sačuvaj
              </Button>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Otkaži
              </Button>
            </SRow>
          ) : (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Izmeni
            </Button>
          ))}
      </td>
    </tr>
  );
};

const ValidationRow = ({
  kitchenId,
  row,
  canEdit,
  onSaved,
}: {
  kitchenId: string;
  row: TRecipeValidation;
  canEdit: boolean;
  onSaved: (s: TKitchenSafety) => void;
}) => {
  const [editing, setEditing] = useState(false);
  const [hours, setHours] = useState(String(row.validatedHoldingHours ?? ''));
  const [evidence, setEvidence] = useState('');
  const [reason, setReason] = useState('');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/kitchens/{id}/recipe-validations', {
          params: { path: { id: kitchenId } },
          body: {
            recipeVersionId: row.recipeVersionId,
            validatedHoldingHours: Number(hours),
            evidence,
          },
        }),
      ),
    onSuccess: (s) => {
      setEditing(false);
      onSaved(s);
    },
  });
  const revoke = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/recipe-validations/{id}/revoke', {
          params: { path: { id: row.validationId! } },
          body: { reason },
        }),
      ),
    onSuccess: (s) => {
      setEditing(false);
      onSaved(s);
    },
  });
  const error = save.isError ? save.error : revoke.isError ? revoke.error : null;
  return (
    <tr>
      <th scope="row">
        {row.recipeName} <SMuted>v{row.version}</SMuted>
      </th>
      <td>{MEAL_LABELS[row.mealCategory as keyof typeof MEAL_LABELS] ?? row.mealCategory}</td>
      <td>
        {row.validatedHoldingHours !== null ? (
          `${row.validatedHoldingHours} h`
        ) : (
          <Badge tone="warning">Nije potvrđeno</Badge>
        )}
      </td>
      <td>
        <SRow>
          {row.compatibleModes.length ? (
            row.compatibleModes.map((m) => (
              <Badge key={m} tone="success">
                {modeShort(m)}
              </Badge>
            ))
          ) : (
            <SMuted>nijedan</SMuted>
          )}
        </SRow>
      </td>
      <td>
        {editing ? (
          <SStack $gap={3}>
            {error && <Alert tone="danger">{errorMessage(error)}</Alert>}
            <Input
              label="Potvrđeno sati"
              inputMode="numeric"
              endAdornment="h"
              value={hours}
              onChange={(e) => setHours(e.target.value.replace(/\D/g, ''))}
            />
            <Input
              label="Dokaz (HACCP validacija)"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
            />
            <SRow>
              <Button
                onClick={() => save.mutate()}
                loading={save.isPending}
                disabled={!hours || evidence.trim().length < 3}
              >
                Potvrdi
              </Button>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Otkaži
              </Button>
            </SRow>
            {row.validationId && (
              <SRow>
                <Input
                  label="Razlog povlačenja"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <Button
                  variant="danger"
                  onClick={() => revoke.mutate()}
                  loading={revoke.isPending}
                  disabled={reason.trim().length < 3}
                >
                  Povuci potvrdu
                </Button>
              </SRow>
            )}
          </SStack>
        ) : (
          <SMuted>{row.evidence ?? '—'}</SMuted>
        )}
      </td>
      <td>
        {canEdit && !editing && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {row.validationId ? 'Izmeni' : 'Potvrdi rok'}
          </Button>
        )}
      </td>
    </tr>
  );
};

/** Cross-contact matrix and validated holding times per kitchen (ADR 009). */
export const KitchenSafety = () => {
  const can = useCan();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const safety = useQuery({
    queryKey: PLAN_KEYS.kitchenSafety(kitchenId ?? ''),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/kitchens/{id}/safety', { params: { path: { id: kitchenId! } } })),
    enabled: !!kitchenId,
  });
  const onSaved = (s: TKitchenSafety) =>
    queryClient.setQueryData(PLAN_KEYS.kitchenSafety(s.kitchen.id), s);
  const canEdit = can('allergens.review');
  const data = safety.data;

  return (
    <SStack>
      <KitchenPicker value={kitchenId} onChange={setKitchenId} />
      {safety.isError && <Alert tone="danger">{errorMessage(safety.error)}</Alert>}
      {data && (
        <>
          {data.kitchen.safetyStatus !== 'APPROVED' && (
            <Alert tone="warning" title="Kuhinja nema odobrenje bezbednosti hrane">
              Kupci mogu da vide ponudu, ali ponuda nosi blokadu za plaćanje dok se kuhinja ne
              odobri.
            </Alert>
          )}
          <Card as="section" padding="lg" aria-labelledby="matrix">
            <SSectionHeader>
              <div>
                <SSectionTitle id="matrix">Matrica unakrsnog kontakta</SSectionTitle>
                <p>
                  „Bez potvrđene kontrole” blokira kupce sa tim alergenom; nepoznato znači ručnu
                  proveru. Nikad se ne rešava automatski.
                </p>
              </div>
            </SSectionHeader>
            <Table caption="Alergeni u kuhinji">
              <thead>
                <tr>
                  <th scope="col">Alergen</th>
                  <th scope="col">Stanje</th>
                  <th scope="col">Dokaz</th>
                  <th scope="col">Radnje</th>
                </tr>
              </thead>
              <tbody>
                {data.controls.map((row) => (
                  <ControlRow
                    key={row.allergenCode}
                    kitchenId={data.kitchen.id}
                    row={row}
                    canEdit={canEdit}
                    onSaved={onSaved}
                  />
                ))}
              </tbody>
            </Table>
          </Card>
          <Card as="section" padding="lg" aria-labelledby="holding">
            <SSectionHeader>
              <div>
                <SSectionTitle id="holding">Potvrđeni rok čuvanja po receptu</SSectionTitle>
                <p>
                  Način dostave nosi obrok samo ako je potvrđen rok ≥ minimuma načina:{' '}
                  {data.modes
                    .filter((m) => m.isEnabled)
                    .map((m) => `${modeShort(m.mode)} ${m.minHoldingHours} h`)
                    .join(' · ') || 'nijedan način nije uključen'}
                  .
                </p>
              </div>
            </SSectionHeader>
            <Table caption="Recepti i rok čuvanja">
              <thead>
                <tr>
                  <th scope="col">Recept</th>
                  <th scope="col">Obrok</th>
                  <th scope="col">Rok</th>
                  <th scope="col">Načini dostave</th>
                  <th scope="col">Dokaz</th>
                  <th scope="col">Radnje</th>
                </tr>
              </thead>
              <tbody>
                {data.recipes.map((row) => (
                  <ValidationRow
                    key={row.recipeVersionId}
                    kitchenId={data.kitchen.id}
                    row={row}
                    canEdit={canEdit}
                    onSaved={onSaved}
                  />
                ))}
              </tbody>
            </Table>
          </Card>
        </>
      )}
    </SStack>
  );
};
