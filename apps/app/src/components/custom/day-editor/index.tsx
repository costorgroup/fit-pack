'use client';

import { useState } from 'react';
import { type TDaySlotOptions, unwrap } from '@fitpack/api-client';
import {
  choiceHint,
  choiceState,
  mealChoices,
  OPTION_STATUS_LABELS,
  type TOptionStatus,
} from '@fitpack/contracts';
import { Alert, CheckboxGroup, RadioGroup, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SStack } from '../calendar-view/styles';
import type { TDayEditorProps } from './types';

const BLOCKING: ReadonlySet<string> = new Set([
  'NOT_ELIGIBLE',
  'REQUIRES_MANUAL_REVIEW',
  'MODE_INCOMPATIBLE',
]);

const describe = (o: TDaySlotOptions['options'][number]) => {
  const kcal = o.nutrition.find((n) => n.code === 'ENERGY_KCAL');
  const parts = [
    kcal ? `≈ ${kcal.amount.split('.')[0]} kcal` : null,
    o.contains.length ? `sadrži: ${o.contains.map((a) => a.label.toLowerCase()).join(', ')}` : null,
    o.eligibility && o.eligibility.status !== 'ELIGIBLE'
      ? `${OPTION_STATUS_LABELS[o.eligibility.status as TOptionStatus]} — ${o.eligibility.reasons.map((r) => r.message).join(' ')}`
      : null,
  ];
  return parts.filter(Boolean).join(' · ');
};

/** Meal choice for one editable day; the server re-checks safety, cutoff and version. */
export const DayEditor = ({ dayId, onChanged }: TDayEditorProps) => {
  const queryClient = useQueryClient();
  /** Snack slots the customer unticked and has not filled again yet. */
  const [released, setReleased] = useState<ReadonlySet<string>>(new Set());
  const key = ['me', 'day-options', dayId];
  const options = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/v1/me/consumption-days/{id}/options', { params: { path: { id: dayId } } })),
  });
  const select = useMutation({
    mutationFn: (input: { slotCode: string; menuOptionId: string; expectedVersion: number }) =>
      unwrap(
        api.PUT('/v1/me/meal-selections/{dayId}/{slotCode}', {
          params: { path: { dayId, slotCode: input.slotCode } },
          body: { menuOptionId: input.menuOptionId, expectedVersion: input.expectedVersion },
        }),
      ),
    onSuccess: (data, input) => {
      queryClient.setQueryData(key, data);
      setReleased((now) => new Set([...now].filter((code) => code !== input.slotCode)));
      onChanged();
    },
    onError: () => void options.refetch(),
  });
  if (options.isPending) return <Skeleton height={200} />;
  if (options.isError) return <Alert tone="danger">{apiErrorText(options.error)}</Alert>;
  const data = options.data;
  const blocked = (o: TDaySlotOptions['options'][number]) =>
    !o.eligibility || BLOCKING.has(o.eligibility.status) || select.isPending;
  return (
    <SStack>
      {!data.menuPublished && <Alert tone="info">Meni za ovaj dan još nije objavljen.</Alert>}
      {select.isError && <Alert tone="danger">{apiErrorText(select.error)}</Alert>}
      {mealChoices(data.slots).map((choice) => {
        const legend = `${choice.label} · ${choiceHint(choice.slots.length, choice.options.length)}`;
        const [slot] = choice.slots;
        if (choice.slots.length === 1 && slot) {
          return (
            <RadioGroup
              key={choice.key}
              legend={legend}
              variant="cards"
              value={slot.selectedOptionId ?? ''}
              onChange={(menuOptionId) =>
                select.mutate({
                  slotCode: slot.slotCode,
                  menuOptionId,
                  expectedVersion: slot.selectionVersion,
                })
              }
              options={choice.options.map((o) => ({
                value: o.optionId,
                label: o.name,
                description: describe(o),
                disabled: blocked(o),
              }))}
            />
          );
        }
        const state = choiceState(choice, released);
        return (
          <CheckboxGroup
            key={choice.key}
            legend={legend}
            value={state.checked}
            hint={
              state.open.length
                ? `Izaberi još ${state.open.length}. Dok ne izabereš, važi prethodni izbor.`
                : 'Za drugo jelo prvo skloni jedno od izabranih.'
            }
            onToggle={(optionId, checked) => {
              const current = state.slotOf(optionId);
              if (!checked) {
                if (current) setReleased(new Set([...released, current.slotCode]));
                return;
              }
              // Ticked again before anything replaced it: nothing changed on the server.
              if (current) {
                setReleased(new Set([...released].filter((code) => code !== current.slotCode)));
                return;
              }
              const [target] = state.open;
              if (target)
                select.mutate({
                  slotCode: target.slotCode,
                  menuOptionId: optionId,
                  expectedVersion: target.selectionVersion,
                });
            }}
            options={choice.options.map((o) => ({
              value: o.optionId,
              label: o.name,
              description: describe(o),
              disabled: state.checked.includes(o.optionId)
                ? select.isPending
                : blocked(o) || state.open.length === 0,
            }))}
          />
        );
      })}
    </SStack>
  );
};
