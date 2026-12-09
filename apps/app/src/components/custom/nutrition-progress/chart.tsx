'use client';

import type { TNutrition } from '@fitpack/api-client';
import { SChart } from './styles';

const W = 600;
const H = 200;
const PAD = { top: 12, right: 12, bottom: 28, left: 40 };
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('sr-Latn-RS', { day: 'numeric', month: 'short' });

/** Weight over time: one series, so no legend; the table below carries every value. */
export const WeightChart = ({ measurements }: { measurements: TNutrition['measurements'] }) => {
  const points = [...measurements]
    .reverse()
    .map((m) => ({ t: new Date(m.measuredAt).getTime(), kg: Number(m.weightKg), m }));
  if (points.length < 2) return null;
  const minKg = Math.floor(Math.min(...points.map((p) => p.kg)) - 1);
  const maxKg = Math.ceil(Math.max(...points.map((p) => p.kg)) + 1);
  const t0 = points[0]!.t;
  const t1 = points[points.length - 1]!.t;
  const x = (t: number) =>
    PAD.left + ((t - t0) / Math.max(1, t1 - t0)) * (W - PAD.left - PAD.right);
  const y = (kg: number) =>
    PAD.top + (1 - (kg - minKg) / Math.max(1, maxKg - minKg)) * (H - PAD.top - PAD.bottom);
  const line = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.kg).toFixed(1)}`)
    .join(' ');
  const area = `${line} L${x(t1).toFixed(1)},${H - PAD.bottom} L${x(t0).toFixed(1)},${H - PAD.bottom} Z`;
  const ticks = [minKg, (minKg + maxKg) / 2, maxKg];
  return (
    <SChart viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Težina kroz vreme">
      {ticks.map((kg) => (
        <g key={kg}>
          <line className="grid" x1={PAD.left} x2={W - PAD.right} y1={y(kg)} y2={y(kg)} />
          <text className="axis" x={PAD.left - 8} y={y(kg) + 4} textAnchor="end">
            {kg.toLocaleString('sr-RS', { maximumFractionDigits: 1 })}
          </text>
        </g>
      ))}
      <path className="area" d={area} />
      <path className="line" d={line} />
      {points.map((p) => (
        <circle key={p.m.id} cx={x(p.t)} cy={y(p.kg)} r={5}>
          <title>{`${fmtDate(p.m.measuredAt)}: ${p.kg.toLocaleString('sr-RS')} kg`}</title>
        </circle>
      ))}
      <text className="axis" x={PAD.left} y={H - 6}>
        {fmtDate(points[0]!.m.measuredAt)}
      </text>
      <text className="axis" x={W - PAD.right} y={H - 6} textAnchor="end">
        {fmtDate(points[points.length - 1]!.m.measuredAt)}
      </text>
    </SChart>
  );
};
