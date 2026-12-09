'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Checkbox, Input, Select } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { SMuted, SRow, SStack } from '../catalog-layout';
import { geographyError, SAFETY_STATUS } from '../geography-settings/data';
import type { TKitchenCardProps } from './types';

type TSafety = 'NOT_APPROVED' | 'UNDER_REVIEW' | 'APPROVED' | 'SUSPENDED';

/** One kitchen: capacity, the areas it serves (priority order) and its food-safety status. */
export const KitchenCard = ({
  kitchen,
  city,
  canEdit,
  canApprove,
  onEdit,
  onSaved,
}: TKitchenCardProps) => {
  const [links, setLinks] = useState(() =>
    Object.fromEntries(kitchen.serviceAreas.map((l) => [l.serviceAreaId, String(l.priority)])),
  );
  const [safety, setSafety] = useState({ status: kitchen.safetyStatus as TSafety, reason: '' });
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
    onSuccess: onSaved,
  });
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
      setSafety((s) => ({ ...s, reason: '' }));
    },
  });
  const error = saveLinks.error ?? saveSafety.error;
  const status = SAFETY_STATUS[kitchen.safetyStatus];

  return (
    <SStack $gap={3}>
      <SRow>
        <strong>{kitchen.name}</strong>
        <Badge tone={status?.tone ?? 'info'}>{status?.label ?? kitchen.safetyStatus}</Badge>
        {!kitchen.isActive && <Badge tone="warning">Neaktivna</Badge>}
        {canEdit && (
          <Button size="sm" variant="ghost" onClick={onEdit}>
            Izmeni
          </Button>
        )}
      </SRow>
      <SMuted>
        {kitchen.addressLine} · kapacitet{' '}
        {kitchen.dailyCapacityPortions === null
          ? 'bez ograničenja'
          : `${kitchen.dailyCapacityPortions} obroka dnevno`}
      </SMuted>
      {error && <Alert tone="danger">{geographyError(error)}</Alert>}
      {canEdit && city.serviceAreas.length > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveLinks.mutate();
          }}
        >
          <SStack $gap={3}>
            <SMuted>
              Oblasti koje kuhinja služi. Nova porudžbina ide prvoj kuhinji (manji prioritet) koja
              ima mesta za sve dane plana.
            </SMuted>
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
            <SRow>
              <Button type="submit" size="sm" variant="secondary" loading={saveLinks.isPending}>
                Sačuvaj oblasti
              </Button>
            </SRow>
          </SStack>
        </form>
      )}
      {canApprove && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSafety.mutate();
          }}
        >
          <SRow>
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
            <Button type="submit" size="sm" variant="secondary" loading={saveSafety.isPending}>
              Sačuvaj status
            </Button>
          </SRow>
        </form>
      )}
    </SStack>
  );
};
