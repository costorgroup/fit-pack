'use client';

import { OPTION_STATUS_LABELS, OPTION_STATUS_TONES, type TOptionStatus } from '@fitpack/contracts';
import { Badge } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { CARD_NUTRIENTS, NUTRIENT_SHORT } from './data';
import { SBadges, SCard, SHead, SName, SNutrition, SReasons, SText } from './styles';
import type { TMealCardProps } from './types';

/** One menu option with allergens, nutrition estimate and (for customers) eligibility. */
export const MealCard = ({ option, compact = false }: TMealCardProps) => {
  const status = option.eligibility?.status as TOptionStatus | undefined;
  const allergenBadges = [
    ...option.contains.map((a) => ({
      key: `c-${a.code}`,
      label: a.label,
      tone: 'warning' as const,
    })),
    ...option.mayContain.map((a) => ({
      key: `m-${a.code}`,
      label: `može sadržati: ${a.label.toLowerCase()}`,
      tone: 'neutral' as const,
    })),
    ...option.crossContact.map((a) => ({
      key: `x-${a.code}`,
      label: `unakrsni kontakt: ${a.label.toLowerCase()}`,
      tone: 'neutral' as const,
    })),
  ];
  const nutrients = CARD_NUTRIENTS.map((code) => ({
    code,
    value: option.nutrition.find((n) => n.code === code),
  })).filter((n) => n.value);

  return (
    <SCard $muted={!!status && status !== 'ELIGIBLE'} aria-label={option.name}>
      <SHead>
        <SName>{option.name}</SName>
        {status && <Badge tone={OPTION_STATUS_TONES[status]}>{OPTION_STATUS_LABELS[status]}</Badge>}
      </SHead>
      {!compact && option.description && <SText>{option.description}</SText>}
      {option.eligibility && option.eligibility.reasons.length > 0 && (
        <SReasons>
          {option.eligibility.reasons.map((r) => (
            <li key={`${r.code}-${r.message}`}>{r.message}</li>
          ))}
        </SReasons>
      )}
      {!compact && nutrients.length > 0 && (
        <SNutrition aria-label="Nutritivne vrednosti po porciji (procena)">
          {nutrients.map(({ code, value }) => (
            <div key={code}>
              <dt>{NUTRIENT_SHORT[code]}</dt>
              <dd>{code === 'ENERGY_KCAL' ? value!.amount.split('.')[0] : `${value!.amount} g`}</dd>
            </div>
          ))}
        </SNutrition>
      )}
      <SBadges aria-label="Alergeni">
        {option.allergenDataComplete ? (
          allergenBadges.length ? (
            allergenBadges.map((b) => (
              <Badge key={b.key} tone={b.tone}>
                {b.label}
              </Badge>
            ))
          ) : (
            <Badge tone="neutral">bez deklarisanih alergena</Badge>
          )
        ) : (
          <Badge tone="danger">alergeni nisu potvrđeni</Badge>
        )}
        {option.priceSupplement !== '0.00' && (
          <Badge tone="highlight">+{formatRsd(option.priceSupplement)}</Badge>
        )}
        {option.portionTiers.includes('LARGE') && <Badge tone="info">i velika porcija</Badge>}
      </SBadges>
      {!compact && (option.finishedWeightGrams || option.reheatingInstructions) && (
        <SText>
          {option.finishedWeightGrams ? `${option.finishedWeightGrams} g · ` : ''}
          {option.reheatingInstructions ?? option.storageInstructions}
          {option.nutritionIsEstimate ? ' Nutritivne vrednosti su procena.' : ''}
        </SText>
      )}
    </SCard>
  );
};
