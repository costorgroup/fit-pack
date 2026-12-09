import { useTheme } from '@emotion/react';
import { useState } from 'react';
import { type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { kg, shortDate } from '@/lib/nutrition';
import { SReadout, SWrap } from './styles';
import type { TWeightChartProps } from './types';

const H = 180;
const PAD = { top: 12, right: 12, bottom: 24, left: 36 };

/** Weight over time (one series, so no legend). Tapping a point shows its value; the list below has every value. */
export const WeightChart = ({ measurements }: TWeightChartProps) => {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const points = [...measurements].reverse().map((m) => ({
    id: m.id,
    t: new Date(m.measuredAt).getTime(),
    kg: Number(m.weightKg),
    at: m.measuredAt,
  }));
  if (points.length < 2) return null;
  const minKg = Math.floor(Math.min(...points.map((p) => p.kg)) - 1);
  const maxKg = Math.ceil(Math.max(...points.map((p) => p.kg)) + 1);
  const t0 = points[0]!.t;
  const t1 = points[points.length - 1]!.t;
  const x = (t: number) =>
    PAD.left + ((t - t0) / Math.max(1, t1 - t0)) * (width - PAD.left - PAD.right);
  const y = (v: number) =>
    PAD.top + (1 - (v - minKg) / Math.max(1, maxKg - minKg)) * (H - PAD.top - PAD.bottom);
  const line = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.kg).toFixed(1)}`)
    .join(' ');
  const area = `${line} L${x(t1).toFixed(1)},${H - PAD.bottom} L${x(t0).toFixed(1)},${H - PAD.bottom} Z`;
  const active = points.find((p) => p.id === picked) ?? points[points.length - 1]!;
  const axis = { fill: theme.colors.text.muted, fontSize: 11 };
  const last = points[points.length - 1]!;

  return (
    <SWrap
      onLayout={(e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Težina kroz vreme: od ${kg(points[0]!.kg)} do ${kg(last.kg)}`}
    >
      <SReadout>
        {shortDate(active.at)}: {kg(active.kg)}
      </SReadout>
      {width > 0 ? (
        <Svg width={width} height={H}>
          {[minKg, (minKg + maxKg) / 2, maxKg].map((v) => (
            <Line
              key={v}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(v)}
              y2={y(v)}
              stroke={theme.colors.border.subtle}
              strokeWidth={1}
            />
          ))}
          {[minKg, (minKg + maxKg) / 2, maxKg].map((v) => (
            <SvgText key={`t${v}`} x={PAD.left - 6} y={y(v) + 4} textAnchor="end" {...axis}>
              {v.toLocaleString('sr-RS', { maximumFractionDigits: 1 })}
            </SvgText>
          ))}
          <Path d={area} fill={theme.colors.accent.soft} />
          <Path
            d={line}
            stroke={theme.colors.accent.strong}
            strokeWidth={2}
            fill="none"
            strokeLinejoin="round"
          />
          {points.map((p) => (
            <Circle
              key={p.id}
              cx={x(p.t)}
              cy={y(p.kg)}
              r={p.id === active.id ? 6 : 4}
              fill={theme.colors.accent.strong}
              stroke={theme.colors.surface.primary}
              strokeWidth={2}
            />
          ))}
          {points.map((p) => (
            <Circle
              key={`hit${p.id}`}
              cx={x(p.t)}
              cy={y(p.kg)}
              r={18}
              fill="transparent"
              onPress={() => setPicked(p.id)}
            />
          ))}
          <SvgText x={PAD.left} y={H - 6} {...axis}>
            {shortDate(points[0]!.at)}
          </SvgText>
          <SvgText x={width - PAD.right} y={H - 6} textAnchor="end" {...axis}>
            {shortDate(last.at)}
          </SvgText>
        </Svg>
      ) : null}
    </SWrap>
  );
};
