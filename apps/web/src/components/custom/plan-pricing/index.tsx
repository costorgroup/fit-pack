'use client';

import { useState } from 'react';
import {
  CALORIE_TIER_NAMES,
  levelCards,
  LEVELS_BY_SEX,
  planIntentQuery,
  PORTION_TIER_LABELS,
  tierKcal,
  type TCalorieTier,
  type TLevelSex,
} from '@fitpack/contracts';
import { Checkbox, SegmentedControl, Select } from '@fitpack/ui-web';
import { splitWindows } from '@/lib/delivery-windows';
import { programName } from '@/lib/i18n/content';
import { ClosableNote } from '../closable-note';
import { FilterRow } from '../filter-row';
import { useSiteLocale, useText } from '../locale-provider';
import { TEXT } from './data';
import { savingsOf, toGroups } from './groups';
import { PackageItem } from './package-item';
import { SGroup, SHeader, SMuted, SPartial, SWrap } from './styles';
import type { TPlanPricingProps } from './types';

/**
 * Published gross prices (VAT included) for one diet and calorie level (ADR 038, ADR 040).
 * The partial packages differ only in the meals, so one checkbox switches all prices; the binding
 * amount for an address comes from the quote in the app.
 */
export const PlanPricing = ({ plans, programs, registerUrl, noteHidden }: TPlanPricingProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const [diet, setDiet] = useState(programs[0]?.id);
  const [partial, setPartial] = useState(false);
  const [sex, setSex] = useState<TLevelSex>('FEMALE');
  const [picked, setPicked] = useState<TCalorieTier>('KCAL_2000');
  if (!plans || plans.plans.length === 0) {
    return (
      <SWrap>
        <SHeader>
          <h1>{text.title}</h1>
          <p>{text.none}</p>
        </SHeader>
      </SWrap>
    );
  }
  const program = programs.find((p) => p.id === diet) ?? programs[0];
  const group = program?.priceGroup ?? 'STANDARD';
  const tiers = LEVELS_BY_SEX[sex].filter((t) =>
    plans.plans.some((p) => p.prices.some((r) => r.portionTier === t)),
  );
  // The other sex may not have the picked level: take the nearest one.
  const tier =
    [...tiers].sort(
      (a, b) => Math.abs(tierKcal(a) - tierKcal(picked)) - Math.abs(tierKcal(b) - tierKcal(picked)),
    )[0] ?? picked;
  const effect = levelCards(sex, null).find((l) => l.tier === tier)?.effect;
  const pricesOf = (kind: 'FULL_DAY' | 'PARTIAL') =>
    plans.plans
      .filter((p) => p.kind === kind)
      .flatMap((p) => p.prices)
      .filter((p) => p.priceGroup === group && p.portionTier === tier);
  const partialPrices = pricesOf('PARTIAL');
  const isPartial = partial && partialPrices.length > 0;
  const groups = toGroups(
    isPartial ? partialPrices : pricesOf('FULL_DAY'),
    isPartial ? text.two : text.full,
    text,
  );
  const oneDay = groups.flatMap((g) => g.items).find((i) => i.key === '1');
  const { evening, morning } = splitWindows(plans.windows);
  const slots = [
    ...(evening.length > 0 ? [text.evening(evening.join(text.or))] : []),
    ...(morning.length > 0 ? [text.morning(morning.join(text.or))] : []),
  ];
  return (
    <SWrap>
      <SHeader>
        <h1>
          {text.title} — {plans.cityName}
        </h1>
        {effect && <p>{text.intro(CALORIE_TIER_NAMES[tier], sex === 'MALE', effect)}</p>}
      </SHeader>
      {slots.length > 0 && (
        <ClosableNote note="delivery" initiallyHidden={noteHidden} title={text.deliveryTitle}>
          {text.delivery} {slots.join(text.or)}.
        </ClosableNote>
      )}
      <FilterRow
        pills={
          program && (
            <SegmentedControl
              legend={text.diet}
              options={programs.map((p) => ({ value: p.id, label: programName(p, locale) }))}
              value={program.id}
              onChange={setDiet}
            />
          )
        }
        aside={
          <SegmentedControl
            legend={text.sex}
            options={[
              { value: 'FEMALE', label: text.women },
              { value: 'MALE', label: text.men },
            ]}
            value={sex}
            onChange={setSex}
          />
        }
        select={
          <Select
            label={text.calories}
            hideLabel
            options={tiers.map((t) => ({ value: t, label: PORTION_TIER_LABELS[t] }))}
            value={tier}
            onChange={(event) => setPicked(event.target.value as TCalorieTier)}
          />
        }
      />
      {groups.map((g) => (
        <SGroup key={g.title} aria-label={g.title}>
          <h2>{g.title}</h2>
          <ul>
            {g.items.map((item) => (
              <li key={item.key}>
                <PackageItem
                  item={item}
                  savings={savingsOf(item, oneDay)}
                  registerUrl={
                    registerUrl &&
                    `${registerUrl}?${planIntentQuery({
                      programId: program?.id ?? null,
                      sex,
                      tier,
                      kind: isPartial ? 'PARTIAL' : 'FULL_DAY',
                      mealDays: item.prices[0]?.consumptionDays ?? null,
                    })}`
                  }
                />
              </li>
            ))}
          </ul>
        </SGroup>
      ))}
      {partialPrices.length > 0 && (
        <SPartial>
          <Checkbox
            label={text.partial}
            checked={partial}
            onChange={(event) => setPartial(event.target.checked)}
          />
        </SPartial>
      )}
      <SMuted>{text.note}</SMuted>
    </SWrap>
  );
};
