import { unwrap } from '@fitpack/api-client';
import { Alert, Button, Card } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SLead, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

/** Native stand-in for the bank page with the development adapter (no money moves). */
const DevPayScreen = () => {
  const router = useRouter();
  const { intent: intentId, group: groupId } = useLocalSearchParams<{
    intent?: string;
    group?: string;
  }>();
  const intent = useQuery({
    queryKey: ['dev-payment', intentId ?? groupId, !!groupId],
    queryFn: () =>
      unwrap(
        groupId
          ? api.GET('/v1/dev/payments/group/{groupId}', { params: { path: { groupId } } })
          : api.GET('/v1/dev/payments/{intentId}', { params: { path: { intentId: intentId! } } }),
      ),
    enabled: !!(intentId ?? groupId),
  });
  const complete = useMutation({
    mutationFn: (outcome: 'SUCCESS' | 'FAILURE') =>
      unwrap(
        groupId
          ? api.POST('/v1/dev/payments/group/{groupId}/complete', {
              params: { path: { groupId } },
              body: { outcome },
            })
          : api.POST('/v1/dev/payments/{intentId}/complete', {
              params: { path: { intentId: intentId! } },
              body: { outcome },
            }),
      ),
    onSuccess: () =>
      router.replace({
        pathname: '/checkout/status',
        params: groupId ? { group: groupId } : { order: intent.data!.orderId },
      }),
  });
  const data = intent.data;
  return (
    <Screen>
      <Alert
        tone="warning"
        title="Razvojna simulacija plaćanja"
        message="Zamenjuje stranicu banke dok pružalac plaćanja nije ugovoren. Novac se ne prenosi."
      />
      {!intentId && !groupId ? <Alert tone="danger" message="Nedostaje oznaka plaćanja." /> : null}
      {intent.isError ? <Alert tone="danger" message={errorMessage(intent.error)} /> : null}
      {complete.isError ? <Alert tone="danger" message={errorMessage(complete.error)} /> : null}
      {data ? (
        <Card>
          <SLead>
            {groupId ? 'Zajedničko plaćanje' : 'Porudžbina'} {data.orderNumber}
          </SLead>
          <STitle>{formatRsd(data.amount)}</STitle>
          {data.status !== 'PENDING' ? (
            <Alert tone="info" message={`Ovaj pokušaj plaćanja je već završen (${data.status}).`} />
          ) : (
            <>
              <Button
                label="Simuliraj uspešno plaćanje"
                fullWidth
                onPress={() => complete.mutate('SUCCESS')}
                loading={complete.isPending && complete.variables === 'SUCCESS'}
              />
              <Button
                label="Simuliraj odbijeno plaćanje"
                variant="danger-soft"
                fullWidth
                onPress={() => complete.mutate('FAILURE')}
                loading={complete.isPending && complete.variables === 'FAILURE'}
              />
            </>
          )}
        </Card>
      ) : null}
    </Screen>
  );
};

export default DevPayScreen;
