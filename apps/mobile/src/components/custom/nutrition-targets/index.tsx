import { useTheme } from '@emotion/react';
import styled from '@emotion/native';
import type { TNutritionTargets } from '@fitpack/api-client';
import { Alert, Card } from '@fitpack/ui-native';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const MACRO_COLORS = { protein: '#C9752F', carbs: '#8CDF25', fat: '#5C8FD6' } as const;

const SKcal = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: 34,
  color: theme.colors.text.primary,
}));
const SSmall = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.muted,
}));
const SRow = styled.View({ flexDirection: 'row', justifyContent: 'space-between' });
const SName = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));
const SValue = styled.Text(({ theme }) => ({
  ...theme.typography.numeric.medium,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));

/** Daily calories as a ring plus protein / carbohydrate / fat bars (labels carry meaning). */
export const NutritionTargets = ({
  targets,
  status,
  fine = true,
}: {
  targets: TNutritionTargets | null | undefined;
  status: string;
  fine?: boolean;
}) => {
  const theme = useTheme();
  if (status === 'UNDER_18')
    return (
      <Alert
        tone="info"
        title="Preporuka kalorija samo za punoletne"
        message="Za mlađe od 18 godina ne računamo kalorije; obroke birate po ukusu i porciji."
      />
    );
  if (!targets) return null;
  const kcal = { protein: targets.proteinG * 4, carbs: targets.carbsG * 4, fat: targets.fatG * 9 };
  const total = kcal.protein + kcal.carbs + kcal.fat || 1;
  const size = 160;
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const arcs = (['protein', 'carbs', 'fat'] as const).map((key) => {
    const arc = { key, dash: (kcal[key] / total) * c, offset };
    offset += arc.dash;
    return arc;
  });
  return (
    <Card>
      <View
        accessible
        accessibilityLabel={`${targets.targetKcal} kcal dnevno`}
        style={{
          alignSelf: 'center',
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg
          width={size}
          height={size}
          style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
        >
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={theme.colors.surface.secondary}
            strokeWidth={14}
            fill="none"
          />
          {arcs.map((a) => (
            <Circle
              key={a.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={MACRO_COLORS[a.key]}
              strokeWidth={14}
              fill="none"
              strokeDasharray={`${Math.max(0, a.dash - 3)} ${c}`}
              strokeDashoffset={-a.offset}
              strokeLinecap="round"
            />
          ))}
        </Svg>
        <SKcal>{targets.targetKcal.toLocaleString('sr-RS')}</SKcal>
        <SSmall>kcal dnevno</SSmall>
      </View>
      {(
        [
          ['protein', 'Proteini', targets.proteinG],
          ['carbs', 'Ugljeni hidrati', targets.carbsG],
          ['fat', 'Masti', targets.fatG],
        ] as const
      ).map(([key, name, grams]) => (
        <View key={key} style={{ gap: 4 }}>
          <SRow>
            <SName>{name}</SName>
            <SValue>
              {grams} g · {Math.round((kcal[key] / total) * 100)}%
            </SValue>
          </SRow>
          <View
            style={{
              height: 10,
              borderRadius: 5,
              backgroundColor: theme.colors.surface.secondary,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${Math.round((kcal[key] / total) * 100)}%`,
                height: '100%',
                backgroundColor: MACRO_COLORS[key],
              }}
            />
          </View>
        </View>
      ))}
      {targets.notes.map((n) => (
        <SSmall key={n}>• {n}</SSmall>
      ))}
      {fine ? (
        <SSmall>
          Procena po Mifflin–St Jeor formuli (održavanje ≈{' '}
          {targets.maintenanceKcal.toLocaleString('sr-RS')} kcal). Nije medicinski savet.
        </SSmall>
      ) : null}
    </Card>
  );
};
