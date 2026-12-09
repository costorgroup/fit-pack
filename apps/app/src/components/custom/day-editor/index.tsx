'use client';

import { type TDaySlotOptions, unwrap } from '@fitpack/api-client';
import { OPTION_STATUS_LABELS, type TOptionStatus } from '@fitpack/contracts';
import { Alert, RadioGroup, Skeleton } from '@fitpack/ui-web';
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
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      onChanged();
    },
    onError: () => void options.refetch(),
  });
  if (options.isPending) return <Skeleton height={200} />;
  if (options.isError) return <Alert tone="danger">{apiErrorText(options.error)}</Alert>;
  const data = options.data;
  return (
    <SStack>
      {!data.menuPublished && <Alert tone="info">Meni za ovaj dan još nije objavljen.</Alert>}
      {select.isError && <Alert tone="danger">{apiErrorText(select.error)}</Alert>}
      {data.slots.map((slot) => (
        <RadioGroup
          key={slot.slotCode}
          legend={slot.slotLabel}
          variant="cards"
          value={slot.selectedOptionId ?? ''}
          onChange={(menuOptionId) =>
            select.mutate({
              slotCode: slot.slotCode,
              menuOptionId,
              expectedVersion: slot.selectionVersion,
            })
          }
          options={slot.options.map((o) => ({
            value: o.optionId,
            label: o.name,
            description: describe(o),
            disabled: !o.eligibility || BLOCKING.has(o.eligibility.status) || select.isPending,
          }))}
        />
      ))}
    </SStack>
  );
};
