'use client';

import { unwrap } from '@fitpack/api-client';
import { Input } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { type TStepProps, usePlanOptions } from '@/lib/plan';
import { useScreens } from '@/lib/wizard';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SPromo, SPromoToggle } from './styles';

const SCREENS = ['duration'] as const;

/**
 * Plan length (ADR 029): 7 or 21 days (weekdays only or every day, chosen earlier) or a one-day
 * trial, and an optional promo code. Prices hold for this period only.
 */
export const PlanDurationStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(SCREENS, props);
  const options = usePlanOptions();
  const plan = onboarding.plan;
  const [durationId, setDurationId] = useState(plan.durationId ?? '');
  const [promo, setPromo] = useState(plan.promoCode ?? '');
  const [promoOpen, setPromoOpen] = useState(!!plan.promoCode);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/package', {
          body: { durationId, promoCode: promo.trim() || null },
        }),
      ),
    onSuccess: onDone,
  });
  const cellFor = (id: string) =>
    options.data?.prices.find(
      (p) =>
        p.durationId === id &&
        p.packageTemplateId === plan.packageTemplateId &&
        p.portionTier === plan.portionTier &&
        p.daysPerWeek === plan.daysPerWeek &&
        p.deliveryMode === plan.deliveryMode,
    );
  const priceFor = (id: string) => cellFor(id)?.grossAmount;
  const daysFor = (id: string) => cellFor(id)?.mealDays ?? 0;
  const durations = (options.data?.durations ?? []).filter((d) => priceFor(d.id));
  // Badge only a real fact: the lowest price per meal day (comparison only, never shown).
  const perDay = (d: (typeof durations)[number]) => Number(priceFor(d.id)) / daysFor(d.id);
  const describe = (d: (typeof durations)[number]) => {
    if (d.isTrial) return 'Jedan dan sa obrocima, bez pretplate. Jednom po kupcu.';
    const days = daysFor(d.id);
    return plan.daysPerWeek === 7
      ? `${days} dana sa obrocima, i vikendom`
      : `${days} dana sa obrocima, radnim danima`;
  };
  const cheapest = durations.length > 1 ? Math.min(...durations.map(perDay)) : null;
  const cheapestCount = durations.filter((d) => perDay(d) === cheapest).length;

  return (
    <WizardStep
      screenKey="duration"
      eyebrow="Paket"
      title="Koliko dugo?"
      hint="Cena važi za ovaj period; sledeći se plaća po ceni važećoj u trenutku obnove. Pauza pre roka ne troši dan."
      error={save.isError ? apiErrorText(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!durationId}
      submitLabel="Izračunaj ponudu"
      onBack={screens.back}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <OptionCards
        legend="Trajanje"
        value={durationId}
        onChange={setDurationId}
        options={durations.map((d) => ({
          value: d.id,
          label: d.label,
          description: describe(d),
          meta: formatRsd(priceFor(d.id)!),
          illustration: d.isTrial ? ('gift' as const) : ('calendar' as const),
          badge:
            cheapest !== null && cheapestCount === 1 && perDay(d) === cheapest
              ? 'Najpovoljnije po danu'
              : undefined,
        }))}
      />
      <SPromo>
        {promoOpen ? (
          <Input
            label="Promo kod"
            value={promo}
            autoCapitalize="characters"
            autoFocus
            onChange={(e) => setPromo(e.target.value.toUpperCase())}
            maxLength={32}
          />
        ) : (
          <SPromoToggle type="button" onClick={() => setPromoOpen(true)}>
            Imate promo kod?
          </SPromoToggle>
        )}
      </SPromo>
    </WizardStep>
  );
};
