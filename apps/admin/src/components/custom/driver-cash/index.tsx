'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatRsd, toDecimal } from '@/lib/catalog';
import { CASH_STATUS_LABELS, DELIVERY_KEYS } from '@/lib/delivery';
import { localToday } from '@/lib/kitchen';
import { SMuted, SNum, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

/** End-of-shift cash (spec §11.4 step 6, §13.3): count and hand over what was collected. */
export const DriverCash = () => {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(localToday);
  const [counted, setCounted] = useState('');
  const [note, setNote] = useState('');
  const key = DELIVERY_KEYS.driverShift(date);
  const shift = useQuery({
    queryKey: key,
    queryFn: () => unwrap(api.GET('/v1/driver/cash-shift', { params: { query: { date } } })),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
  });
  const submit = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/driver/cash-shift/submit', {
          body: { countedAmount: toDecimal(counted) ?? '', note: note || undefined, date },
        }),
      ),
    onSuccess: (data) => queryClient.setQueryData(key, data),
  });
  const s = shift.data;
  const diff = s && counted ? Number(toDecimal(counted)) - Number(s.expectedAmount) : 0;

  return (
    <SStack $gap={4}>
      <Input label="Dan" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {shift.isPending && <Skeleton height={160} />}
      {shift.error && <Alert tone="danger">{errorMessage(shift.error)}</Alert>}
      {s && (
        <Card as="section" padding="md" aria-labelledby="shift">
          <SStack $gap={4}>
            <SSectionHeader>
              <div>
                <SSectionTitle id="shift">Gotovina za predaju</SSectionTitle>
                <p>
                  Naplaćeno: <SNum>{formatRsd(s.expectedAmount)}</SNum> ({s.collections.length}{' '}
                  naplata)
                </p>
              </div>
              <Badge
                tone={
                  s.status === 'RECONCILED'
                    ? 'success'
                    : s.status === 'SUBMITTED'
                      ? 'info'
                      : 'neutral'
                }
              >
                {CASH_STATUS_LABELS[s.status] ?? s.status}
              </Badge>
            </SSectionHeader>
            {s.openStops > 0 && (
              <Alert tone="warning">
                Imate još {s.openStops} nezavršenih stajališta. Završite ih ili prijavite neuspele
                dostave pre predaje.
              </Alert>
            )}
            {s.collections.length > 0 && (
              <Table caption="Naplate">
                <thead>
                  <tr>
                    <th scope="col">Kupac</th>
                    <th scope="col">Iznos</th>
                    <th scope="col">Vreme</th>
                  </tr>
                </thead>
                <tbody>
                  {s.collections.map((c) => (
                    <tr key={`${c.orderNumber}-${c.collectedAt}`}>
                      <td>
                        {c.customer}
                        <br />
                        <SMuted>
                          {c.orderNumber} · {c.routeCode}
                        </SMuted>
                      </td>
                      <td>
                        <SNum>{formatRsd(c.amount)}</SNum>
                      </td>
                      <td>{formatInstant(c.collectedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
            {s.status === 'OPEN' ? (
              <SStack $gap={3}>
                <Input
                  label="Koliko predajete (RSD)"
                  inputMode="decimal"
                  value={counted}
                  onChange={(e) => setCounted(e.target.value)}
                />
                {diff !== 0 && (
                  <Input
                    label={`Objasnite razliku (${diff.toFixed(2)} RSD)`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                )}
                {submit.error && (
                  <Alert tone="danger">
                    {[errorMessage(submit.error), ...errorLines(submit.error)].join(' ')}
                  </Alert>
                )}
                <Button
                  fullWidth
                  onClick={() => submit.mutate()}
                  loading={submit.isPending}
                  disabled={!counted}
                >
                  Predaj gotovinu
                </Button>
              </SStack>
            ) : (
              <SMuted>
                Predato {formatRsd(s.driverCountedAmount)}
                {s.status === 'RECONCILED' && (
                  <>
                    {' '}
                    · usaglašeno {formatRsd(s.countedAmount)}, razlika {formatRsd(s.discrepancy)}
                  </>
                )}
              </SMuted>
            )}
          </SStack>
        </Card>
      )}
    </SStack>
  );
};
