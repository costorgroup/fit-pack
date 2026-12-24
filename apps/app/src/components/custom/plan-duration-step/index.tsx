'use client';

import { unwrap } from '@fitpack/api-client';
import { pricesForProgram, planChoices } from '@fitpack/contracts';
import { Alert, Input } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { type TStepProps, usePlanOptions } from '@/lib/plan';
import { clearPlanIntent, readPlanIntent } from '@/lib/plan-intent';
import { useDraft, useScreens } from '@/lib/wizard';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SPromo, SPromoToggle } from './styles';

const SCREENS = ['duration'] as const;

/**
 * How long (ADR 038): a test day, or a weekly or three-week subscription without or with
 * weekends, and an optional promo code. Prices hold for this period only.
 */
export const PlanDurationStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(SCREENS, props);
  const options = usePlanOptions();
  const plan = onboarding.plan;
  const [picked, setPicked] = useDraft(
    'PACKAGE_SELECTION.choice',
    `${plan.durationId}:${plan.daysPerWeek}`,
  );
  const [intent] = useState(readPlanIntent);
  const [promo, setPromo] = useDraft('PACKAGE_SELECTION.promo', plan.promoCode ?? '');
  const [promoOpen, setPromoOpen] = useState(!!promo);
  const groups = planChoices(
    options.data?.durations ?? [],
    pricesForProgram(options.data, plan.programId),
    plan,
  );
  const choices = groups.flatMap((g) => g.choices);
  // The test day has one choice, whatever the saved number of days per week.
  const choice =
    choices.find((c) => c.key === picked) ??
    choices.find((c) => c.durationId === picked.split(':')[0] && c.label === '1 dan') ??
    choices.find((c) => c.mealDays === intent?.mealDays);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/package', {
          body: {
            durationId: choice!.durationId,
            daysPerWeek: choice!.daysPerWeek,
            promoCode: promo.trim() || null,
          },
        }),
      ),
    onSuccess: (next) => {
      clearPlanIntent();
      onDone(next);
    },
  });

  return (
    <WizardStep
      screenKey="duration"
      eyebrow="Paket"
      title="Koliko dugo?"
      hint="Cena važi za ovaj period; sledeći se plaća po ceni važećoj u trenutku obnove. Pauza pre roka ne troši dan."
      error={save.isError ? apiErrorText(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!choice}
      submitLabel="Izračunaj ponudu"
      onBack={screens.back}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      {options.data && groups.length === 0 && (
        <Alert tone="info">Za izabrani paket trenutno nema cena.</Alert>
      )}
      {groups.map((g) => (
        <OptionCards
          key={g.key}
          legend={g.hint ? `${g.title} — ${g.hint}` : g.title}
          hideLegend={false}
          value={choice?.key ?? ''}
          onChange={setPicked}
          options={g.choices.map((c) => ({
            value: c.key,
            label: c.label,
            description: c.description,
            meta: formatRsd(c.amount),
            illustration: g.isTrial ? 'gift' : 'calendar',
            badge: c.bestPerDay ? 'Najpovoljnije po danu' : undefined,
          }))}
        />
      ))}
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
