import { unwrap } from '@fitpack/api-client';
import { OPTION_STATUS_LABELS, type TOptionStatus } from '@fitpack/contracts';
import { Alert, RadioGroup } from '@fitpack/ui-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { SLead } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const BLOCKING = new Set(['NOT_ELIGIBLE', 'REQUIRES_MANUAL_REVIEW', 'MODE_INCOMPATIBLE']);

/** Meal choice for one editable day; the server re-checks safety, cutoff and version. */
const DayScreen = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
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
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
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
      {data?.slots.map((slot) => (
        <RadioGroup
          key={slot.slotCode}
          legend={slot.slotLabel}
          variant="cards"
          value={slot.selectedOptionId}
          onChange={(menuOptionId) =>
            select.mutate({
              slotCode: slot.slotCode,
              menuOptionId,
              expectedVersion: slot.selectionVersion,
            })
          }
          options={slot.options.map((o) => {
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
              disabled: !status || BLOCKING.has(status) || select.isPending,
            };
          })}
        />
      ))}
    </Screen>
  );
};

export default DayScreen;
