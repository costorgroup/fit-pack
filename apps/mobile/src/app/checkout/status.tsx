import { unwrap } from '@fitpack/api-client';
import { PAYMENT_STATUS_LABELS } from '@fitpack/contracts';
import { Alert, Button } from '@fitpack/ui-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { SLead, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { intentFrom } from '@/lib/plan';
import { formatRsd } from '@fitpack/utils';

/** Household group payment (ADR 019): one payment, one order per person. */
const GroupStatus = ({ groupId }: { groupId: string }) => {
  const router = useRouter();
  const status = useQuery({
    queryKey: ['checkouts', 'group', groupId],
    queryFn: () =>
      unwrap(api.GET('/v1/checkouts/household/{groupId}', { params: { path: { groupId } } })),
    refetchInterval: (q) => (q.state.data?.payment?.status === 'PENDING' ? 2000 : false),
  });
  const data = status.data;
  const state = data?.payment?.status;
  return (
    <Screen onRefresh={() => void status.refetch()} refreshing={status.isRefetching}>
      {status.isError ? <Alert tone="danger" message={errorMessage(status.error)} /> : null}
      {!data ? (
        <ActivityIndicator />
      ) : state === 'PAID' ? (
        <>
          <STitle accessibilityRole="header">Plaćeno za sve: {data.orders.length} plana</STitle>
          <SLead>
            {formatRsd(data.payment!.amount)}. Svaka osoba ima svoj plan i kalendar; obroke birate
            do roka.
          </SLead>
          <Button label="Domaćinstvo" fullWidth onPress={() => router.dismissTo('/household')} />
        </>
      ) : state === 'FAILED' ? (
        <>
          <STitle accessibilityRole="header">Plaćanje nije uspelo</STitle>
          <SLead>
            Ništa nije naplaćeno. Planove možete platiti ponovo, zajedno ili pojedinačno.
          </SLead>
          <Button
            label="Pokušaj ponovo"
            fullWidth
            onPress={() => router.replace('/checkout/household')}
          />
        </>
      ) : (
        <>
          <STitle accessibilityRole="header">Čekamo potvrdu plaćanja</STitle>
          <ActivityIndicator />
        </>
      )}
    </Screen>
  );
};

/** Server-confirmed order status (polled); a redirect never marks anything as paid. */
const StatusScreen = () => {
  const { order, group } = useLocalSearchParams<{ order?: string; group?: string }>();
  return group ? <GroupStatus groupId={group} /> : <OrderStatus orderId={order ?? ''} />;
};

const OrderStatus = ({ orderId }: { orderId: string }) => {
  const router = useRouter();
  const status = useQuery({
    queryKey: ['checkouts', orderId],
    queryFn: () => unwrap(api.GET('/v1/checkouts/{id}', { params: { path: { id: orderId } } })),
    refetchInterval: (q) => {
      const o = q.state.data?.order;
      return o && o.status === 'PENDING_PAYMENT' && o.paymentStatus === 'PENDING' ? 2000 : false;
    },
  });
  const retry = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/payments/{orderId}/start', { params: { path: { orderId } } })),
    onSuccess: (r) => {
      const intent = r.payment?.redirectUrl ? intentFrom(r.payment.redirectUrl) : null;
      if (intent) router.replace({ pathname: '/checkout/dev-pay', params: { intent } });
      else void status.refetch();
    },
  });
  const order = status.data?.order;
  return (
    <Screen onRefresh={() => void status.refetch()} refreshing={status.isRefetching}>
      {status.isError ? <Alert tone="danger" message={errorMessage(status.error)} /> : null}
      {!order ? <ActivityIndicator /> : null}
      {order?.status === 'CONFIRMED' ? (
        <>
          <STitle accessibilityRole="header">Porudžbina {order.number} je potvrđena</STitle>
          <SLead>
            {PAYMENT_STATUS_LABELS[order.paymentStatus]}. Obroke birate u kalendaru do roka.
          </SLead>
          <Button label="Otvori kalendar" fullWidth onPress={() => router.dismissTo('/calendar')} />
        </>
      ) : order?.status === 'PENDING_PAYMENT' && order.paymentStatus === 'FAILED' ? (
        <>
          <STitle accessibilityRole="header">Plaćanje nije uspelo</STitle>
          <SLead>Ništa nije naplaćeno.</SLead>
          {retry.isError ? <Alert tone="danger" message={errorMessage(retry.error)} /> : null}
          <Button
            label="Pokušaj ponovo"
            fullWidth
            onPress={() => retry.mutate()}
            loading={retry.isPending}
          />
        </>
      ) : order?.status === 'PENDING_PAYMENT' ? (
        <>
          <STitle accessibilityRole="header">Čekamo potvrdu plaćanja</STitle>
          <ActivityIndicator />
        </>
      ) : order ? (
        <STitle accessibilityRole="header">Porudžbina je istekla</STitle>
      ) : null}
    </Screen>
  );
};

export default StatusScreen;
