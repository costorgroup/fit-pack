'use client';

import { unwrap } from '@fitpack/api-client';
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@fitpack/contracts';
import { Alert, Button, ButtonLink, Card, Spinner } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { SAmount, SRow, SStack, SWrap } from '../dev-payment/styles';

/** After the provider redirect: polls the server (the source of truth) until the order settles. */
export const PaymentStatus = () => {
  const groupId = useSearchParams().get('group');
  return groupId ? <GroupPaymentStatus groupId={groupId} /> : <OrderPaymentStatus />;
};

/** One payment for several household members: every order settles from the same webhook. */
const GroupPaymentStatus = ({ groupId }: { groupId: string }) => {
  const status = useQuery({
    queryKey: ['checkouts', 'group', groupId],
    queryFn: () =>
      unwrap(api.GET('/v1/checkouts/household/{groupId}', { params: { path: { groupId } } })),
    refetchInterval: (q) => (q.state.data?.payment?.status === 'PENDING' ? 2000 : false),
  });
  if (status.isError) return <Alert tone="danger">{apiErrorText(status.error)}</Alert>;
  const data = status.data;
  const paid = data?.payment?.status === 'PAID';
  const failed = data?.payment?.status === 'FAILED';
  return (
    <SWrap>
      <Card padding="lg">
        <SStack aria-live="polite">
          {!data ? (
            <Spinner />
          ) : paid ? (
            <>
              <h1>Plaćeno za sve: {data.orders.length} plana</h1>
              <SAmount>{formatRsd(data.payment!.amount)}</SAmount>
              <p>Svaka osoba ima svoj plan i kalendar. Obroke birate do roka uz svaki dan.</p>
              <SRow>
                <ButtonLink href="/household">Domaćinstvo</ButtonLink>
                <ButtonLink href="/calendar" variant="secondary">
                  Kalendar
                </ButtonLink>
              </SRow>
            </>
          ) : failed ? (
            <>
              <h1>Plaćanje nije uspelo</h1>
              <p>Ništa nije naplaćeno. Planove možete platiti ponovo, zajedno ili pojedinačno.</p>
              <ButtonLink href="/checkout/household">Pokušaj ponovo</ButtonLink>
            </>
          ) : (
            <>
              <h1>Čekamo potvrdu plaćanja</h1>
              <p>Potvrdu šalje pružalac plaćanja; ova stranica se sama osvežava.</p>
              <Spinner />
            </>
          )}
        </SStack>
      </Card>
    </SWrap>
  );
};

const OrderPaymentStatus = () => {
  const queryClient = useQueryClient();
  const orderId = useSearchParams().get('order');
  const status = useQuery({
    queryKey: ['checkouts', orderId],
    queryFn: () => unwrap(api.GET('/v1/checkouts/{id}', { params: { path: { id: orderId! } } })),
    enabled: !!orderId,
    refetchInterval: (q) => {
      const order = q.state.data?.order;
      return order && order.status === 'PENDING_PAYMENT' && order.paymentStatus === 'PENDING'
        ? 2000
        : false;
    },
  });
  const retry = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/payments/{orderId}/start', { params: { path: { orderId: orderId! } } })),
    onSuccess: (r) => {
      if (r.payment?.redirectUrl) window.location.assign(r.payment.redirectUrl);
      else void queryClient.invalidateQueries({ queryKey: ['checkouts', orderId] });
    },
  });
  if (!orderId) return <Alert tone="danger">Nedostaje broj porudžbine.</Alert>;
  if (status.isError) return <Alert tone="danger">{apiErrorText(status.error)}</Alert>;
  const order = status.data?.order;
  const confirmed = order?.status === 'CONFIRMED';
  const failed = order?.paymentStatus === 'FAILED' && order.status === 'PENDING_PAYMENT';
  return (
    <SWrap>
      <Card padding="lg">
        <SStack aria-live="polite">
          {!order ? (
            <Spinner />
          ) : confirmed ? (
            <>
              <h1>Porudžbina {order.number} je potvrđena</h1>
              <SAmount>{formatRsd(order.totalAmount)}</SAmount>
              <p>
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}. Obroke birate u kalendaru do roka uz
                svaki dan.
              </p>
              <SRow>
                <ButtonLink href="/calendar">Otvori kalendar</ButtonLink>
                <ButtonLink href="/dashboard" variant="secondary">
                  Na početnu
                </ButtonLink>
              </SRow>
            </>
          ) : failed ? (
            <>
              <h1>Plaćanje nije uspelo</h1>
              <p>Ništa nije naplaćeno. Možete pokušati ponovo dok porudžbina ne istekne.</p>
              {retry.isError && <Alert tone="danger">{apiErrorText(retry.error)}</Alert>}
              <Button onClick={() => retry.mutate()} loading={retry.isPending}>
                Pokušaj ponovo
              </Button>
            </>
          ) : order.status === 'PENDING_PAYMENT' ? (
            <>
              <h1>Čekamo potvrdu plaćanja</h1>
              <p>Potvrdu šalje pružalac plaćanja; ova stranica se sama osvežava.</p>
              <Spinner />
            </>
          ) : (
            <>
              <h1>Porudžbina: {ORDER_STATUS_LABELS[order.status]}</h1>
              <ButtonLink href="/onboarding">Napravi novu ponudu</ButtonLink>
            </>
          )}
        </SStack>
      </Card>
    </SWrap>
  );
};
