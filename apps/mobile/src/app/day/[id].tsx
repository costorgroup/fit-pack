import { useState } from 'react';
import { type TDaySlotOptions, unwrap } from '@fitpack/api-client';
import {
  choiceHint,
  choiceState,
  mealChoices,
  OPTION_STATUS_LABELS,
  type TOptionStatus,
} from '@fitpack/contracts';
import { Alert, CheckboxGroup, RadioGroup } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { SLead } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const BLOCKING = new Set(['NOT_ELIGIBLE', 'REQUIRES_MANUAL_REVIEW', 'MODE_INCOMPATIBLE']);

const toOption = (o: TDaySlotOptions['options'][number]) => {
  const kcal = o.nutrition.find((n) => n.code === 'ENERGY_KCAL');
  const status = o.eligibility?.status as TOptionStatus | undefined;
  return {
    value: o.optionId,
    label: o.name,
    description: [
      kcal ? `≈ ${kcal.amount.split('.')[0]} kcal` : null,
      o.contains.length
        ? `sadrži: ${o.contains.map((a) => a.label.toLowerCase()).join(', ')}`
        : null,
      status && status !== 'ELIGIBLE' ? OPTION_STATUS_LABELS[status] : null,
    ]
      .filter(Boolean)
      .join(' · '),
    disabled: !status || BLOCKING.has(status),
  };
};

/** Meal choice for one editable day; the server re-checks safety, cutoff and version. */
const DayScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  /** Snack slots the customer unticked and has not filled again yet. */
  const [released, setReleased] = useState<ReadonlySet<string>>(new Set());
  const key = ['me', 'day-options', id];
  const options = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/v1/me/consumption-days/{id}/options', { params: { path: { id } } })),
  });
  const select = useMutation({
    mutationFn: (input: { slotCode: string; menuOptionId: string; expectedVersion: number }) =>
      unwrap(
        api.PUT('/v1/me/meal-selections/{dayId}/{slotCode}', {
          params: { path: { dayId: id, slotCode: input.slotCode } },
          body: { menuOptionId: input.menuOptionId, expectedVersion: input.expectedVersion },
        }),
      ),
    onSuccess: (data, input) => {
      queryClient.setQueryData(key, data);
      setReleased((now) => new Set([...now].filter((code) => code !== input.slotCode)));
      void queryClient.invalidateQueries({ queryKey: ['me', 'calendar'] });
    },
    onError: () => void options.refetch(),
  });
  const data = options.data;
  return (
    <Screen onRefresh={() => void options.refetch()} refreshing={options.isRefetching}>
      {options.isError ? <Alert tone="danger" message={errorMessage(options.error)} /> : null}
      {select.isError ? <Alert tone="danger" message={errorMessage(select.error)} /> : null}
      {data && !data.menuPublished ? (
        <Alert tone="info" message="Meni za ovaj dan još nije objavljen." />
      ) : null}
      {data ? (
        <SLead>Izbor se čuva odmah. Obroke koji nisu bezbedni za vas ne nudimo.</SLead>
      ) : null}
      {mealChoices(data?.slots ?? []).map((choice) => {
        const legend = `${choice.label} · ${choiceHint(choice.slots.length, choice.options.length)}`;
        const [slot] = choice.slots;
        if (choice.slots.length === 1 && slot) {
          return (
            <RadioGroup
              key={choice.key}
              legend={legend}
              variant="cards"
              value={slot.selectedOptionId}
              onChange={(menuOptionId) =>
                select.mutate({
                  slotCode: slot.slotCode,
                  menuOptionId,
                  expectedVersion: slot.selectionVersion,
                })
              }
              options={choice.options.map((o) => {
                const option = toOption(o);
                return { ...option, disabled: option.disabled || select.isPending };
              })}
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
            options={choice.options.map((o) => {
              const option = toOption(o);
              return {
                ...option,
                disabled: state.checked.includes(o.optionId)
                  ? select.isPending
                  : option.disabled || select.isPending || state.open.length === 0,
              };
            })}
          />
        );
      })}
    </Screen>
  );
};

export default DayScreen;
