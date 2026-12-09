'use client';

import { type TDailyPoint, type TMetric, unwrap } from '@fitpack/api-client';
import { formatLocalDate } from '@fitpack/contracts';
import { Alert, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { localToday, plusDays } from '@/lib/kitchen';
import { SMuted, SNum, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';
import { SChart, SDelta, STile, STiles } from './styles';

const num = new Intl.NumberFormat('sr-RS', { maximumFractionDigits: 1 });

const formatValue = (m: Pick<TMetric, 'unit'>, value: string) =>
  m.unit === 'money'
    ? formatRsd(value)
    : m.unit === 'percent'
      ? `${num.format(Number(value))} %`
      : num.format(Number(value));

const delta = (m: TMetric) => {
  if (m.previous === null) return null;
  const now = Number(m.value);
  const before = Number(m.previous);
  if (before === 0)
    return now === 0 ? '= kao prethodni period' : `prethodno ${formatValue(m, m.previous)}`;
  const pct = ((now - before) / Math.abs(before)) * 100;
  const arrow = Math.abs(pct) < 0.5 ? '=' : pct > 0 ? '↑' : '↓';
  return `${arrow} ${num.format(Math.abs(pct))} % (prethodno ${formatValue(m, m.previous)})`;
};

/** Daily gross sales as thin bars (one series: the title names it), with a hover readout. */
const SalesChart = ({ daily }: { daily: TDailyPoint[] }) => {
  const [active, setActive] = useState<number | null>(null);
  const W = 640;
  const H = 220;
  const PAD = { l: 8, r: 8, t: 12, b: 24 };
  const max = Math.max(1, ...daily.map((d) => Number(d.sales)));
  const slot = (W - PAD.l - PAD.r) / Math.max(1, daily.length);
  const barW = Math.max(2, Math.min(28, slot - 2));
  const y = (v: number) => H - PAD.b - (v / max) * (H - PAD.t - PAD.b);
  const point = active !== null ? daily[active] : null;
  const labelEvery = Math.ceil(daily.length / 8);
  return (
    <SChart>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Prodaja po danu (bruto RSD)"
        onMouseLeave={() => setActive(null)}
      >
        {[0.5, 1].map((f) => (
          <line
            key={f}
            className="grid"
            x1={PAD.l}
            x2={W - PAD.r}
            y1={y(max * f)}
            y2={y(max * f)}
          />
        ))}
        <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} />
        {daily.map((d, i) => {
          const x = PAD.l + i * slot + (slot - barW) / 2;
          const top = y(Number(d.sales));
          const h = H - PAD.b - top;
          const r = Math.min(4, h / 2, barW / 2);
          return (
            <g key={d.date}>
              {h > 0 && (
                <path
                  className={`bar${active === i ? ' active' : ''}`}
                  d={`M${x},${H - PAD.b} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${H - PAD.b} Z`}
                />
              )}
              <rect
                className="hit"
                x={PAD.l + i * slot}
                y={PAD.t}
                width={slot}
                height={H - PAD.t}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                tabIndex={0}
                aria-label={`${formatLocalDate(d.date)}: ${formatRsd(d.sales)}`}
              />
              {i % labelEvery === 0 && (
                <text
                  className="axis"
                  x={PAD.l + i * slot + slot / 2}
                  y={H - 6}
                  textAnchor="middle"
                >
                  {formatLocalDate(d.date, false)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption>
        {point
          ? `${formatLocalDate(point.date)} · prodato ${formatRsd(point.sales)} · ${point.mealsEaten} obroka za jelo · ${point.boxesDelivered} kutija isporučeno`
          : `Najviše: ${formatRsd(String(max))} · pređite mišem preko stubića`}
      </figcaption>
    </SChart>
  );
};

/** Management dashboard (spec §15.1, §15.7): period vs previous period, daily series. */
export const AnalyticsDashboard = () => {
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [range, setRange] = useState(() => ({
    from: plusDays(localToday(), -6),
    to: localToday(),
  }));
  const summary = useQuery({
    queryKey: ['admin', 'analytics', kitchenId, range.from, range.to],
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/analytics', {
          params: { path: { id: kitchenId! }, query: range },
        }),
      ),
    enabled: !!kitchenId && range.from <= range.to,
  });
  const s = summary.data;
  return (
    <SStack>
      <SRow>
        <KitchenPicker value={kitchenId} onChange={setKitchenId} />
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
      {summary.isPending && kitchenId && <Skeleton height={320} />}
      {summary.error && <Alert tone="danger">{errorMessage(summary.error)}</Alert>}
      {s && (
        <>
          <SMuted>
            Poređenje sa periodom {formatLocalDate(s.previousFrom)} –{' '}
            {formatLocalDate(s.previousTo)}. Prodaja je po danu potvrde porudžbine; obroci po danu
            jela; troškovi po danu proizvodnje.
          </SMuted>
          <Card as="section" padding="lg" aria-labelledby="sales-chart">
            <SSectionHeader>
              <SSectionTitle id="sales-chart">Prodaja po danu (bruto, RSD)</SSectionTitle>
            </SSectionHeader>
            <SalesChart daily={s.daily} />
            <details>
              <summary>Tabela po danima</summary>
              <Table caption="Dnevni podaci">
                <thead>
                  <tr>
                    <th scope="col">Dan</th>
                    <th scope="col">Prodato</th>
                    <th scope="col">Obroka za jelo</th>
                    <th scope="col">Isporučeno kutija</th>
                    <th scope="col">Materijal</th>
                  </tr>
                </thead>
                <tbody>
                  {s.daily.map((d) => (
                    <tr key={d.date}>
                      <td>{formatLocalDate(d.date)}</td>
                      <td>
                        <SNum>{formatRsd(d.sales)}</SNum>
                      </td>
                      <td>
                        <SNum>{d.mealsEaten}</SNum>
                      </td>
                      <td>
                        <SNum>{d.boxesDelivered}</SNum>
                      </td>
                      <td>
                        <SNum>{formatRsd(d.materialCost)}</SNum>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </details>
          </Card>
          {s.groups.map((g) => (
            <Card key={g.key} as="section" padding="lg" aria-labelledby={`g-${g.key}`}>
              <SSectionHeader>
                <SSectionTitle id={`g-${g.key}`}>{g.title}</SSectionTitle>
              </SSectionHeader>
              <STiles>
                {g.metrics.map((m) => {
                  const d = delta(m);
                  return (
                    <STile key={m.key}>
                      <dt>{m.label}</dt>
                      <dd>{formatValue(m, m.value)}</dd>
                      {d && <SDelta>{d}</SDelta>}
                      {m.note && <SMuted>{m.note}</SMuted>}
                    </STile>
                  );
                })}
              </STiles>
            </Card>
          ))}
        </>
      )}
    </SStack>
  );
};
