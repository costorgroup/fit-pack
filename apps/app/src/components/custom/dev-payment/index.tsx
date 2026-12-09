'use client';

import { unwrap } from '@fitpack/api-client';
import { PAYMENT_METHOD_LABELS } from '@fitpack/contracts';
import { Alert, Button, Card, Skeleton } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SAmount, SRow, SStack, SWrap } from './styles';

/**
 * Stand-in for a bank's hosted payment page (development adapter only). It asks the API to
 * emit the same signed webhook a real provider would send; no card data, no money.
 */
export const DevPayment = () => {
  const router = useRouter();
  const params = useSearchParams();
  // A household payment covers several orders (ADR 019).
  const groupId = params.get('group');
  const intentId = params.get('intent') ?? groupId;
  const intent = useQuery({
    queryKey: ['dev-payment', intentId, !!groupId],
    queryFn: () =>
      unwrap(
        groupId
          ? api.GET('/v1/dev/payments/group/{groupId}', { params: { path: { groupId } } })
          : api.GET('/v1/dev/payments/{intentId}', { params: { path: { intentId: intentId! } } }),
      ),
    enabled: !!intentId,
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
      router.push(
        (groupId
          ? `/checkout/return?group=${groupId}`
          : `/checkout/return?order=${intent.data!.orderId}`) as Route,
      ),
  });
  if (!intentId) return <Alert tone="danger">Nedostaje oznaka plaćanja.</Alert>;
  if (intent.isPending) return <Skeleton height={300} />;
  if (intent.isError) return <Alert tone="danger">{apiErrorText(intent.error)}</Alert>;
  const data = intent.data;
  return (
    <SWrap>
      <Card padding="lg" elevated>
        <SStack>
          <Alert tone="warning" title="Razvojna simulacija plaćanja">
            Ova stranica zamenjuje stranicu banke dok ugovor sa pružaocem plaćanja ne bude potpisan.
            Novac se ne prenosi i podaci o kartici se ne unose.
          </Alert>
          <p>
            {groupId ? 'Zajedničko plaćanje' : 'Porudžbina'} {data.orderNumber} ·{' '}
            {PAYMENT_METHOD_LABELS[data.method] ?? data.method}
          </p>
          <SAmount>{formatRsd(data.amount)}</SAmount>
          {complete.isError && <Alert tone="danger">{apiErrorText(complete.error)}</Alert>}
          {data.status !== 'PENDING' ? (
            <Alert tone="info">Ovaj pokušaj plaćanja je već završen ({data.status}).</Alert>
          ) : (
            <SRow>
              <Button
                onClick={() => complete.mutate('SUCCESS')}
                loading={complete.isPending && complete.variables === 'SUCCESS'}
              >
                Simuliraj uspešno plaćanje
              </Button>
              <Button
                variant="danger"
                onClick={() => complete.mutate('FAILURE')}
                loading={complete.isPending && complete.variables === 'FAILURE'}
              >
                Simuliraj odbijeno plaćanje
              </Button>
            </SRow>
          )}
        </SStack>
      </Card>
    </SWrap>
  );
};
