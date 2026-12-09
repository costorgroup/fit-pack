import { unwrap } from '@fitpack/api-client';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@fitpack/contracts';
import { Alert } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { SettingsCard, SettingsNote, SettingsRow, SettingsSection } from '../settings-list';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('sr-Latn-RS', { timeZone: 'Europe/Belgrade' });

export const OrdersPage = () => {
  const router = useRouter();
  const orders = useQuery({
    queryKey: ['me', 'orders'],
    queryFn: () => unwrap(api.GET('/v1/me/orders')),
  });
  const credit = useQuery({
    queryKey: ['me', 'credit'],
    queryFn: () => unwrap(api.GET('/v1/me/credit')),
  });
  return (
    <>
      <SettingsSection title="Kredit">
        <SettingsCard>
          <SettingsRow
            icon="wallet"
            label="Stanje kredita"
            value={credit.data ? formatRsd(credit.data.balance) : '—'}
            detail="Koristi se automatski pri sledećem plaćanju."
          />
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title="Porudžbine">
        {orders.isError ? <Alert tone="danger" message={errorMessage(orders.error)} /> : null}
        {orders.isPending ? <ActivityIndicator /> : null}
        {orders.data?.length ? (
          <SettingsCard>
            {orders.data.map((o) => (
              <SettingsRow
                key={o.id}
                icon="receipt"
                label={`${o.number} · ${o.packageName}`}
                detail={`${date(o.createdAt)} · ${ORDER_STATUS_LABELS[o.status] ?? o.status} · ${PAYMENT_STATUS_LABELS[o.paymentStatus] ?? o.paymentStatus} · ${PAYMENT_METHOD_LABELS[o.paymentMethod] ?? o.paymentMethod}`}
                value={formatRsd(o.totalAmount)}
                onPress={() =>
                  router.push({ pathname: '/checkout/status', params: { order: o.id } })
                }
              />
            ))}
          </SettingsCard>
        ) : orders.data ? (
          <SettingsNote>Još nemate porudžbina.</SettingsNote>
        ) : null}
      </SettingsSection>
    </>
  );
};
