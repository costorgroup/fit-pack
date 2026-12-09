'use client';

import { unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import {
  Alert,
  Card,
  Input,
  ProgressBar,
  SegmentedControl,
  Skeleton,
  Table,
} from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { localToday, plusDays } from '@/lib/kitchen';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { LOAD_DAYS, loadState } from './data';
import { SCell, SKitchenCell, SScroll } from './styles';

/**
 * Planned meals per kitchen and day against daily capacity (ADR 014). New plans go to the
 * first kitchen of the area with room on every day; a full kitchen-day is labelled.
 */
export const KitchenLoadBoard = () => {
  const [from, setFrom] = useState(() => plusDays(localToday(), 1));
  const [days, setDays] = useState<(typeof LOAD_DAYS)[number]>(14);
  const load = useQuery({
    queryKey: ['admin', 'kitchen-load', from, days],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchen-load', { params: { query: { from, days: String(days) } } }),
      ),
  });
  const dates = load.data?.[0]?.days.map((d) => d.date) ?? [];

  return (
    <Card as="section" padding="lg" aria-labelledby="load-title">
      <SSectionHeader>
        <div>
          <SSectionTitle id="load-title">Opterećenje po kuhinji i danu</SSectionTitle>
          <p>Obroci zakazanih planova (dani obroka) prema dnevnom kapacitetu kuhinje.</p>
        </div>
      </SSectionHeader>
      <SStack $gap={4}>
        <SRow>
          <Input
            label="Od datuma"
            type="date"
            value={from}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
          />
          <SegmentedControl
            legend="Period"
            value={String(days)}
            onChange={(v) => setDays(Number(v) as (typeof LOAD_DAYS)[number])}
            options={LOAD_DAYS.map((d) => ({ value: String(d), label: `${d} dana` }))}
          />
        </SRow>
        {load.isPending && <Skeleton height={220} />}
        {load.error && <Alert tone="danger">{errorMessage(load.error)}</Alert>}
        {load.data && (
          <SScroll>
            <Table caption="Opterećenje kuhinja">
              <thead>
                <tr>
                  <th scope="col">Kuhinja</th>
                  <th scope="col">Kapacitet</th>
                  {dates.map((d) => (
                    <th scope="col" key={d}>
                      {formatLocalDate(d)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {load.data.map((k) => (
                  <tr key={k.kitchenId}>
                    <SKitchenCell>
                      <strong>{k.kitchenName}</strong>
                      <br />
                      <SMuted>
                        {k.cityName}
                        {k.isActive ? '' : ' · neaktivna'}
                      </SMuted>
                    </SKitchenCell>
                    <td>{k.dailyCapacityPortions ?? <SMuted>bez ograničenja</SMuted>}</td>
                    {k.days.map((d) => {
                      const state = loadState(d.utilisation);
                      const capacity = k.dailyCapacityPortions;
                      return (
                        <td key={d.date}>
                          <SCell>
                            <span>{capacity === null ? d.meals : `${d.meals} / ${capacity}`}</span>
                            {capacity !== null && (
                              <ProgressBar
                                compact
                                label={`${k.kitchenName}, ${formatLocalDate(d.date)}`}
                                value={Math.min(d.meals, capacity)}
                                max={capacity}
                                tone={state.tone}
                                valueText={`${d.meals} / ${capacity}`}
                              />
                            )}
                            {state.label && <SMuted>{state.label}</SMuted>}
                          </SCell>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </Table>
          </SScroll>
        )}
      </SStack>
    </Card>
  );
};
