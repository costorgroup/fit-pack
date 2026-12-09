'use client';

import { Alert } from '@fitpack/ui-web';
import { SBar, SCard, SFine, SMacro, SMacros, SNotes, SRing } from './styles';
import type { TNutritionTargetsProps } from './types';

/** Fixed, distinguishable macro colors (labels carry the meaning, never color alone). */
const MACRO_COLORS = { protein: '#C9752F', carbs: '#8CDF25', fat: '#5C8FD6' };

/** Daily calories as a ring plus protein / carbohydrate / fat bars with their share. */
export const NutritionTargets = ({ targets, status, compact = false }: TNutritionTargetsProps) => {
  if (status === 'UNDER_18') {
    return (
      <Alert tone="info" title="Preporuka kalorija samo za punoletne">
        Za mlađe od 18 godina ne računamo kalorije; obroke birate po ukusu i porciji.
      </Alert>
    );
  }
  if (!targets) return null;
  const kcal = {
    protein: targets.proteinG * 4,
    carbs: targets.carbsG * 4,
    fat: targets.fatG * 9,
  };
  const total = kcal.protein + kcal.carbs + kcal.fat || 1;
  const size = compact ? 132 : 172;
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const arcs = (['protein', 'carbs', 'fat'] as const).map((key) => {
    const share = kcal[key] / total;
    const arc = { key, dash: share * c, offset };
    offset += share * c;
    return arc;
  });
  return (
    <SCard $compact={compact} aria-label="Dnevne potrebe">
      <SRing $size={size} role="img" aria-label={`${targets.targetKcal} kcal dnevno`}>
        <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeWidth="14"
          />
          {arcs.map((a) => (
            <circle
              key={a.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={MACRO_COLORS[a.key]}
              strokeWidth="14"
              strokeDasharray={`${Math.max(0, a.dash - 3)} ${c}`}
              strokeDashoffset={-a.offset}
              strokeLinecap="round"
            />
          ))}
        </svg>
        <div>
          <strong>{targets.targetKcal.toLocaleString('sr-RS')}</strong>
          <span>kcal dnevno</span>
        </div>
      </SRing>
      <SMacros>
        {(
          [
            ['protein', 'Proteini', targets.proteinG],
            ['carbs', 'Ugljeni hidrati', targets.carbsG],
            ['fat', 'Masti', targets.fatG],
          ] as const
        ).map(([key, name, grams]) => (
          <SMacro key={key}>
            <div>
              <span>{name}</span>
              <span>
                <b>{grams} g</b> · {Math.round((kcal[key] / total) * 100)}%
              </span>
            </div>
            <SBar $value={kcal[key] / total} $color={MACRO_COLORS[key]} aria-hidden="true" />
          </SMacro>
        ))}
        {targets.notes.length > 0 && (
          <SNotes>
            {targets.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </SNotes>
        )}
      </SMacros>
      {!compact && (
        <SFine>
          Procena po Mifflin–St Jeor formuli i vašoj aktivnosti (održavanje ≈{' '}
          {targets.maintenanceKcal.toLocaleString('sr-RS')} kcal). Nije medicinski savet; za
          zdravstvena stanja posavetujte se sa lekarom ili nutricionistom.
        </SFine>
      )}
    </SCard>
  );
};
