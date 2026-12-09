'use client';

import { unwrap } from '@fitpack/api-client';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatInstant,
} from '@fitpack/contracts';
import { Alert, Badge, ButtonLink, Card, Skeleton } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import {
  SActions,
  SDayHead,
  SDate,
  SMuted,
  SPage,
  SSelections,
  STitle,
} from '../calendar-view/styles';

/** Orders and payment attempts (spec §14.5); fiscal receipts arrive with fiscalization. */
export const BillingHistory = () => {
  const orders = useQuery({
    queryKey: ['me', 'orders'],
    queryFn: () => unwrap(api.GET('/v1/me/orders')),
  });
  const credit = useQuery({
    queryKey: ['me', 'credit'],
    queryFn: () => unwrap(api.GET('/v1/me/credit')),
  });
  if (orders.isPending) return <Skeleton height={300} />;
  if (orders.isError) return <Alert tone="danger">{apiErrorText(orders.error)}</Alert>;
  return (
    <SPage>
      <div>
        <STitle>Plaćanja</STitle>
        <SMuted>
          Fiskalni računi se izdaju preko razvojnog adaptera dok se ne poveže fiskalizacija.
        </SMuted>
      </div>
      {credit.data && Number(credit.data.balance) > 0 && (
        <Alert tone="success" title={`Kredit: ${formatRsd(credit.data.balance)}`}>
          {credit.data.entries[0]?.reason}. Kredit je evidentiran na vašem nalogu; za primenu na
          sledeću kupovinu javite se podršci.
        </Alert>
      )}
      {orders.data.length === 0 && <SMuted>Još nema porudžbina.</SMuted>}
      {orders.data.map((o) => (
        <Card key={o.id} as="article" padding="md" aria-label={o.number}>
          <SDayHead>
            <SDate>
              {o.number} · {o.packageName}
            </SDate>
            <Badge
              tone={
                o.status === 'CONFIRMED'
                  ? 'success'
                  : o.status === 'PENDING_PAYMENT'
                    ? 'warning'
                    : 'neutral'
              }
            >
              {ORDER_STATUS_LABELS[o.status]}
            </Badge>
          </SDayHead>
          <SMuted>
            {formatInstant(o.createdAt)} · {PAYMENT_METHOD_LABELS[o.paymentMethod]} ·{' '}
            {PAYMENT_STATUS_LABELS[o.paymentStatus]} · {formatRsd(o.totalAmount)} (PDV{' '}
            {formatRsd(o.vatAmount)})
          </SMuted>
          <SSelections>
            {o.lines.map((l) => (
              <li key={l.code}>
                <span>{l.label}</span>
                <span>{formatRsd(l.amount)}</span>
              </li>
            ))}
          </SSelections>
          {o.status === 'PENDING_PAYMENT' && (
            <SActions>
              <ButtonLink href={`/checkout/return?order=${o.id}`}>Nastavi plaćanje</ButtonLink>
            </SActions>
          )}
        </Card>
      ))}
    </SPage>
  );
};
