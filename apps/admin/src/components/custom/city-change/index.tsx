'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Modal,
  RadioGroup,
  Select,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

type TTiming = 'ASAP' | 'AFTER_PLAN';
const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');
export const CITY_KEYS = {
  requests: ['admin', 'city-changes'] as const,
  customer: (id: string) => ['admin', 'customer-city', id] as const,
};

type TFuture = {
  open: number;
  locked: number;
  lastDate: string | null;
  lastLockedDate: string | null;
};

/** What each timing means for this customer's plan, in numbers. */
const TimingChoice = ({
  future,
  value,
  onChange,
}: {
  future: TFuture;
  value: TTiming;
  onChange: (t: TTiming) => void;
}) =>
  future.open + future.locked === 0 ? (
    <Alert tone="info">Kupac nema dane sa obrocima pred sobom: grad se menja odmah.</Alert>
  ) : (
    <RadioGroup
      legend="Od kada"
      name="city-timing"
      value={value}
      onChange={(v) => onChange(v as TTiming)}
      options={[
        {
          value: 'AFTER_PLAN',
          label: 'Posle kraja paketa',
          description: `Paket se dostavlja do kraja (${formatLocalDate(future.lastDate!)}); novi grad od sledećeg dana.`,
        },
        {
          value: 'ASAP',
          label: 'Što pre',
          description:
            future.open > 0
              ? `Otkazuje se ${future.open} dana koji se još mogu menjati (za povraćaj ili kredit u Plaćanjima).${future.locked ? ` ${future.locked} već zaključanih dana stiže na staru adresu.` : ''}`
              : `Svi preostali dani (${future.locked}) su već zaključani i stižu na staru adresu.`,
        },
      ]}
    />
  );

const useCities = () =>
  useQuery({
    queryKey: ['public', 'cities'],
    queryFn: () => unwrap(api.GET('/v1/public/cities')),
  });

/** Staff move a customer to another city (ADR 034). */
export const CustomerCityModal = ({
  customer,
  onClose,
}: {
  customer: { id: string; name: string } | null;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const cities = useCities();
  const info = useQuery({
    queryKey: CITY_KEYS.customer(customer?.id ?? ''),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/customers/{id}/city', { params: { path: { id: customer!.id } } })),
    enabled: !!customer,
  });
  const [toCityId, setToCityId] = useState('');
  const [timing, setTiming] = useState<TTiming>('AFTER_PLAN');
  const [reason, setReason] = useState('');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/customers/{id}/city', {
          params: { path: { id: customer!.id } },
          body: { toCityId, timing, reason: reason.trim() },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'customers'] });
      void queryClient.invalidateQueries({ queryKey: CITY_KEYS.requests });
      setReason('');
      setToCityId('');
      onClose();
    },
  });
  const current = info.data?.city?.id;
  const options = (cities.data ?? []).filter((c) => c.id !== current);
  return (
    <Modal
      open={customer !== null}
      onClose={onClose}
      title="Promena grada"
      description={
        customer ? `${customer.name} · sada: ${info.data?.city?.name ?? '—'}` : undefined
      }
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={!toCityId || reason.trim().length < 3}
          >
            Promeni grad
          </Button>
        </>
      }
    >
      {info.isPending ? (
        <Skeleton height={160} />
      ) : (
        <SStack $gap={3}>
          {save.error && <Alert tone="danger">{errorText(save.error)}</Alert>}
          {info.data?.openRequest && (
            <Alert tone="warning">
              Kupac već ima zahtev za prelazak u {info.data.openRequest.toCity.name}; ova promena ga
              zamenjuje.
            </Alert>
          )}
          <Select
            label="Novi grad"
            placeholder="Izaberite grad"
            value={toCityId}
            onChange={(e) => setToCityId(e.target.value)}
            options={options.map((c) => ({ value: c.id, label: c.name }))}
          />
          {info.data && (
            <TimingChoice future={info.data.futureDays} value={timing} onChange={setTiming} />
          )}
          <Textarea
            label="Razlog (vidi se u reviziji)"
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
          />
        </SStack>
      )}
    </Modal>
  );
};

/** Customers' requests to move to another city (Zahtevi za izmenu, ADR 034). */
export const CityChangeRequests = () => {
  const queryClient = useQueryClient();
  const can = useCan();
  const list = useQuery({
    queryKey: CITY_KEYS.requests,
    queryFn: () => unwrap(api.GET('/v1/admin/city-change-requests')),
    enabled: can('customers.read'),
  });
  type TRow = NonNullable<typeof list.data>[number];
  const [approving, setApproving] = useState<TRow | null>(null);
  const [rejecting, setRejecting] = useState<TRow | null>(null);
  const [timing, setTiming] = useState<TTiming>('AFTER_PLAN');
  const [reason, setReason] = useState('');
  const done = (rows: TRow[]) => {
    queryClient.setQueryData(CITY_KEYS.requests, rows);
    setApproving(null);
    setRejecting(null);
    setReason('');
  };
  const approve = useMutation({
    mutationFn: (r: TRow) =>
      unwrap(
        api.POST('/v1/admin/city-change-requests/{id}/approve', {
          params: { path: { id: r.id } },
          body: { timing, ...(reason.trim() ? { reason: reason.trim() } : {}) },
        }),
      ),
    onSuccess: done,
  });
  const reject = useMutation({
    mutationFn: (r: TRow) =>
      unwrap(
        api.POST('/v1/admin/city-change-requests/{id}/reject', {
          params: { path: { id: r.id } },
          body: { reason: reason.trim() },
        }),
      ),
    onSuccess: done,
  });
  const canWrite = can('customers.write');
  if (!can('customers.read')) return null;

  return (
    <section aria-labelledby="city-changes">
      <SStack $gap={3}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="city-changes">Promena grada</SSectionTitle>
            <p>Zahtevi kupaca i zakazane promene. Grad kupca menjate i u Kupci.</p>
          </div>
        </SSectionHeader>
        {list.error && <Alert tone="danger">{errorText(list.error)}</Alert>}
        {list.isPending ? (
          <Skeleton height={120} />
        ) : list.data?.length === 0 ? (
          <SMuted>Nema otvorenih zahteva za promenu grada.</SMuted>
        ) : (
          <Table caption="Zahtevi za promenu grada">
            <thead>
              <tr>
                <th scope="col">Kupac</th>
                <th scope="col">Iz → u</th>
                <th scope="col">Od kada</th>
                <th scope="col">Paket</th>
                <th scope="col">Stanje</th>
                {canWrite && <th scope="col">Radnje</th>}
              </tr>
            </thead>
            <tbody>
              {list.data?.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.customerName}
                    <br />
                    <SMuted>{r.customerEmail}</SMuted>
                    {r.note && (
                      <>
                        <br />
                        <SMuted>„{r.note}“</SMuted>
                      </>
                    )}
                  </td>
                  <td>
                    {r.fromCity?.name ?? '—'} → {r.toCity.name}
                  </td>
                  <td>{r.timing === 'ASAP' ? 'Što pre' : 'Posle kraja paketa'}</td>
                  <td>
                    {r.futureDays.lastDate
                      ? `do ${formatLocalDate(r.futureDays.lastDate)} · ${r.futureDays.open} otvorenih, ${r.futureDays.locked} zaključanih`
                      : 'nema dana pred sobom'}
                  </td>
                  <td>
                    {r.status === 'SCHEDULED' ? (
                      <Badge tone="success">od {formatLocalDate(r.applyOn!)}</Badge>
                    ) : (
                      <Badge tone="warning">čeka odluku</Badge>
                    )}
                    <br />
                    <SMuted>{formatInstant(r.createdAt)}</SMuted>
                  </td>
                  {canWrite && (
                    <td>
                      {r.status === 'PENDING' && (
                        <SRow>
                          <Button
                            size="sm"
                            onClick={() => {
                              setTiming(r.timing as TTiming);
                              setReason('');
                              approve.reset();
                              setApproving(r);
                            }}
                          >
                            Odobri
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReason('');
                              reject.reset();
                              setRejecting(r);
                            }}
                          >
                            Odbij
                          </Button>
                        </SRow>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </SStack>
      <Modal
        open={approving !== null}
        onClose={() => setApproving(null)}
        title={approving ? `Prelazak u ${approving.toCity.name}` : ''}
        description={approving ? approving.customerName : undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => setApproving(null)}>
              Otkaži
            </Button>
            <Button onClick={() => approve.mutate(approving!)} loading={approve.isPending}>
              Odobri
            </Button>
          </>
        }
      >
        {approve.error && <Alert tone="danger">{errorText(approve.error)}</Alert>}
        {approving && (
          <TimingChoice future={approving.futureDays} value={timing} onChange={setTiming} />
        )}
        <Textarea
          label="Napomena (nije obavezno)"
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
        />
      </Modal>
      <Modal
        open={rejecting !== null}
        onClose={() => setRejecting(null)}
        title="Odbij zahtev"
        description={rejecting ? `${rejecting.customerName} → ${rejecting.toCity.name}` : undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>
              Otkaži
            </Button>
            <Button
              variant="danger"
              onClick={() => reject.mutate(rejecting!)}
              loading={reject.isPending}
              disabled={reason.trim().length < 3}
            >
              Odbij
            </Button>
          </>
        }
      >
        {reject.error && <Alert tone="danger">{errorText(reject.error)}</Alert>}
        <Textarea
          label="Razlog (kupac ga vidi u obaveštenju)"
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
        />
      </Modal>
    </section>
  );
};
