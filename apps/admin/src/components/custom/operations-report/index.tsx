'use client';

import { unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import { Alert, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { DELIVERY_KEYS, MODE_LABELS } from '@/lib/delivery';
import { plusDays } from '@/lib/kitchen';
import { SMuted, SNum, SRow, SSectionHeader, SSectionTitle } from '../catalog-layout';
import type { TOperationsReportProps } from './types';

/**
 * Daily operations (spec §11.5): meals eaten, production portions, boxes, unique addresses,
 * courier stops, routes and couriers are different numbers and are shown side by side.
 */
export const OperationsReport = ({ kitchenId, date }: TOperationsReportProps) => {
  const [range, setRange] = useState(() => ({ from: plusDays(date, -3), to: plusDays(date, 3) }));
  const report = useQuery({
    queryKey: DELIVERY_KEYS.report(kitchenId, range.from, range.to),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/reports/operations', {
          params: { path: { id: kitchenId }, query: range },
        }),
      ),
    enabled: range.from <= range.to,
  });

  return (
    <Card as="section" padding="lg" aria-labelledby="report">
      <SSectionHeader>
        <div>
          <SSectionTitle id="report">Pregled operacija</SSectionTitle>
          <p>
            Obroci se broje po danu jela, porcije i kutije po danu otpreme. Više pretplata na jednoj
            adresi = jedno stajalište, više kutija.
            {report.data && <> Aktivnih pretplata: {report.data.activeSubscriptions}.</>}
          </p>
        </div>
        <SRow>
          <Input
            label="Od"
            type="date"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
          <Input
            label="Do"
            type="date"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </SRow>
      </SSectionHeader>
      {report.isPending && <Skeleton height={160} />}
      {report.error && <Alert tone="danger">{errorMessage(report.error)}</Alert>}
      {report.data && (
        <Table caption="Operacije po danu">
          <thead>
            <tr>
              <th scope="col">Dan</th>
              <th scope="col">Kupci / obroci</th>
              <th scope="col">Porcije</th>
              <th scope="col">Kutije / adrese</th>
              <th scope="col">Stajališta / rute / vozači</th>
              <th scope="col">Isporuka</th>
              <th scope="col">Pouzeće</th>
            </tr>
          </thead>
          <tbody>
            {report.data.days.map((d) => (
              <tr key={d.date}>
                <td>{formatLocalDate(d.date)}</td>
                <td>
                  <SNum>
                    {d.consumingCustomers} / {d.meals}
                  </SNum>
                </td>
                <td>
                  <SNum>{d.productionPortions}</SNum>
                </td>
                <td>
                  <SNum>
                    {d.boxes} / {d.uniqueAddresses}
                  </SNum>
                  {d.modes.length > 0 && (
                    <>
                      <br />
                      <SMuted>
                        {d.modes
                          .map((m) => `${MODE_LABELS[m.mode] ?? m.mode} ${m.shipments}`)
                          .join(' · ')}
                      </SMuted>
                    </>
                  )}
                </td>
                <td>
                  <SNum>
                    {d.stops} / {d.routes} / {d.couriers}
                  </SNum>
                  {Number(d.plannedKm) > 0 && <SMuted> · {d.plannedKm} km (procena)</SMuted>}
                </td>
                <td>
                  <SNum>{d.delivered}</SNum> isporučeno
                  <br />
                  <SMuted>
                    {d.onTime} na vreme · {d.late} kasni · {d.failed} neuspelo
                    {d.reattempted > 0 && <> · {d.reattempted} ponovljeno</>}
                  </SMuted>
                </td>
                <td>
                  <SNum>{formatRsd(d.codCollected)}</SNum>
                  <br />
                  <SMuted>
                    od {formatRsd(d.codExpected)}
                    {Number(d.codOutstanding) > 0 && <> · duguje {formatRsd(d.codOutstanding)}</>}
                  </SMuted>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
};
