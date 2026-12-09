'use client';

import { unwrap } from '@fitpack/api-client';
import { DAYS_PER_WEEK_SHORT, PORTION_TIER_LABELS, type TPortionTier } from '@fitpack/contracts';
import { Alert, FoodGroupPicture, FoodIllustration } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { RECOMMENDATION_KEY, useNutrition } from '@/lib/nutrition';
import { priceFrom, type TStepProps, usePlanOptions } from '@/lib/plan';
import { useScreens } from '@/lib/wizard';
import { SLOT_ILLUSTRATIONS } from '../onboarding-flow/illustration-map';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SMeals, SNote, SWeek } from './styles';

type TDays = 5 | 7;
/** Weekdays only, or every day (ADR 026). */
const DAYS: TDays[] = [5, 7];
const SCREENS = ['package', 'portion', 'days'] as const;
const WEEKDAYS: Record<TDays, string> = {
  5: 'Ponedeljak – petak, vikendom ne',
  7: 'Svakog dana, i subotom i nedeljom',
};

/** Meal pattern (package), then portion size, then days per week, one question each. */
export const MealPlanStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(SCREENS, props);
  const options = usePlanOptions();
  const [packageId, setPackageId] = useState(onboarding.plan.packageTemplateId ?? '');
  const [tier, setTier] = useState<TPortionTier>(onboarding.plan.portionTier ?? 'STANDARD');
  const [days, setDays] = useState<TDays>((onboarding.plan.daysPerWeek as TDays | null) ?? 5);
  // Fit to the customer's estimated daily need (only when they shared body data).
  const nutrition = useNutrition();
  const recommendation = useQuery({
    queryKey: RECOMMENDATION_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/nutrition/recommendation')),
    enabled: !!nutrition.data?.targets,
  });
  const fit = recommendation.data?.available ? recommendation.data : null;
  const fitFor = (pkg: string, t: TPortionTier) =>
    fit?.options.find((o) => o.packageTemplateId === pkg && o.portionTier === t);
  const fitText = (pkg: string, t: TPortionTier) => {
    const f = fitFor(pkg, t);
    return f
      ? `≈ ${f.estimatedKcal.toLocaleString('sr-RS')} kcal dnevno, ${f.coveragePercent}% vaše procene`
      : null;
  };
  const recommended = fit?.recommended ?? null;
  useEffect(() => {
    // Preselect the fit once, unless the customer already chose a package.
    if (!recommended || onboarding.plan.packageTemplateId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPackageId((current) => current || recommended.packageTemplateId);
    setTier(recommended.portionTier as TPortionTier);
  }, [recommended, onboarding.plan.packageTemplateId]);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/meals', {
          body: { packageTemplateId: packageId, portionTier: tier, daysPerWeek: days },
        }),
      ),
    onSuccess: onDone,
  });
  const data = options.data;
  const prices = (data?.prices ?? []).filter((p) => p.packageTemplateId === packageId);
  const hasTier = (t: TPortionTier) => prices.some((p) => p.portionTier === t);
  const hasDays = (d: TDays) => prices.some((p) => p.portionTier === tier && p.daysPerWeek === d);
  const unavailable = data && !data.available ? data.message : null;
  const loadError = options.isError ? apiErrorText(options.error) : null;
  const next = (event: FormEvent) => {
    event.preventDefault();
    screens.next();
  };

  if (screens.key === 'package') {
    return (
      <WizardStep
        screenKey="package"
        eyebrow="Obroci"
        title="Koje obroke želite svakog dana?"
        hint={
          fit?.targetKcal
            ? `Vaša dnevna procena je ${fit.targetKcal.toLocaleString('sr-RS')} kcal; označili smo paket koji joj najbolje odgovara.`
            : 'Tačnu cenu računamo na kraju, za vašu adresu.'
        }
        error={unavailable ?? loadError}
        submitDisabled={!packageId}
        onBack={screens.back}
        onSubmit={next}
      >
        {options.isPending && <p aria-busy="true">Učitavanje ponude…</p>}
        {data?.available && (
          <OptionCards
            legend="Paket"
            value={packageId}
            onChange={(id) => {
              setPackageId(id);
              const forPackage = data.prices.filter((p) => p.packageTemplateId === id);
              if (!forPackage.some((p) => p.portionTier === tier)) setTier('STANDARD');
            }}
            options={data.packages.map((p) => ({
              value: p.id,
              label: p.name,
              badge: recommended?.packageTemplateId === p.id ? 'Preporuka za vas' : undefined,
              description: [p.slots.map((s) => s.label).join(' · '), fitText(p.id, 'STANDARD')]
                .filter(Boolean)
                .join(' — '),
              meta: priceFrom(p.fromPrice),
              visual: (
                <SMeals>
                  <FoodGroupPicture
                    illustration={
                      p.slots.length === 1
                        ? (SLOT_ILLUSTRATIONS[p.slots[0]!.code] ?? 'bowl')
                        : 'plate'
                    }
                    size={44}
                  />
                  <span>{p.slots.length}×</span>
                </SMeals>
              ),
            }))}
          />
        )}
      </WizardStep>
    );
  }

  if (screens.key === 'portion') {
    return (
      <WizardStep
        screenKey="portion"
        title="Kolika porcija vam odgovara?"
        hint="Velika porcija ima više svega, za aktivnije dane i veći apetit."
        submitDisabled={!hasTier(tier)}
        onBack={screens.back}
        onSubmit={next}
      >
        <OptionCards
          legend="Veličina porcije"
          value={tier}
          onChange={(v) => setTier(v as TPortionTier)}
          options={(['STANDARD', 'LARGE'] as const).map((t) => ({
            value: t,
            label: PORTION_TIER_LABELS[t],
            badge:
              recommended?.packageTemplateId === packageId && recommended.portionTier === t
                ? 'Preporuka za vas'
                : undefined,
            description: [
              t === 'STANDARD'
                ? 'Uravnotežena porcija za većinu dana.'
                : hasTier('LARGE')
                  ? 'Oko trećinu više hrane po obroku.'
                  : 'Za ovaj paket trenutno nije u ponudi.',
              fitText(packageId, t),
            ]
              .filter(Boolean)
              .join(' '),
            disabled: !hasTier(t),
            visual: <FoodIllustration name="bowl" size={t === 'STANDARD' ? 34 : 50} />,
          }))}
        />
      </WizardStep>
    );
  }

  return (
    <WizardStep
      screenKey="days"
      title="Samo radnim danima ili i vikendom?"
      hint="Kuhinja kuva svakog dana. Izaberite da li obroke primate samo od ponedeljka do petka ili i vikendom."
      illustration="calendar"
      error={save.isError ? apiErrorText(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!hasDays(days)}
      onBack={screens.back}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <OptionCards
        legend="Dani sa obrocima"
        value={String(days)}
        onChange={(v) => setDays(Number(v) as TDays)}
        options={DAYS.map((d) => ({
          value: String(d),
          label: DAYS_PER_WEEK_SHORT[d],
          description: (
            <>
              {WEEKDAYS[d]}
              <br />
              <SWeek aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <i key={i} data-on={i < d} />
                ))}
              </SWeek>
            </>
          ),
          disabled: !hasDays(d),
        }))}
      />
      {!hasDays(days) && (
        <Alert tone="info">Za izabrani paket i porciju ovaj broj dana nije u ponudi.</Alert>
      )}
      <SNote>Pauza ili preskakanje dana pre roka ne troši dan iz paketa.</SNote>
    </WizardStep>
  );
};
