'use client';

import { unwrap } from '@fitpack/api-client';
import {
  pricesForProgram,
  levelCards,
  LEVELS_BY_SEX,
  macrosText,
  PARTIAL_MEAL_LABELS,
  PARTIAL_MEALS,
  partialMealsOf,
  partialPackageFor,
  plannedNutrition,
  type TCalorieTier,
  type TLevelSex,
  type TPartialMeal,
} from '@fitpack/contracts';
import { Alert, FoodGroupPicture, FoodIllustration } from '@fitpack/ui-web';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { RECOMMENDATION_KEY, useNutrition } from '@/lib/nutrition';
import { priceFrom, type TStepProps, usePlanOptions } from '@/lib/plan';
import { readPlanIntent } from '@/lib/plan-intent';
import { useDraft, useScreens } from '@/lib/wizard';
import { ChoiceTiles } from '../choice-tiles';
import { SLOT_ILLUSTRATIONS } from '../onboarding-flow/illustration-map';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SMeals, SNote } from './styles';

type TKind = 'FULL_DAY' | 'PARTIAL';
const SCREENS_FULL = ['package', 'level'] as const;
const SCREENS_PARTIAL = ['package', 'meals', 'level'] as const;
const lowest = (amounts: string[]) =>
  [...amounts].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0];

/** Waits for the offer, so the saved package opens on the right screens. */
export const MealPlanStep = (props: TStepProps) => {
  const options = usePlanOptions();
  const nutrition = useNutrition();
  const saved = options.data?.packages.find(
    (p) => p.id === props.onboarding.plan.packageTemplateId,
  );
  return (
    <MealPlanFlow
      key={options.isPending || nutrition.isPending ? 'loading' : 'ready'}
      {...props}
      savedKind={(saved?.kind as TKind | undefined) ?? null}
      savedMeals={partialMealsOf(saved)}
      profileSex={nutrition.data?.profile?.sex ?? null}
    />
  );
};

/** Full day or two meals and a snack, which two, then the calorie level (ADR 038). */
const MealPlanFlow = ({
  savedKind,
  savedMeals,
  profileSex,
  ...props
}: TStepProps & {
  savedKind: TKind | null;
  savedMeals: TPartialMeal[];
  profileSex: string | null;
}) => {
  const { onboarding, onDone } = props;
  const [intent] = useState(readPlanIntent);
  const [kind, setKind] = useDraft<TKind | null>(
    'MEAL_PREFERENCES.kind',
    savedKind ?? intent?.kind ?? null,
  );
  const [meals, setMeals] = useDraft<TPartialMeal[]>('MEAL_PREFERENCES.meals', savedMeals);
  const screens = useScreens<'package' | 'meals' | 'level'>(
    kind === 'PARTIAL' ? SCREENS_PARTIAL : SCREENS_FULL,
    props,
  );
  const options = usePlanOptions();
  const nutrition = useNutrition();
  const recommendation = useQuery({
    queryKey: RECOMMENDATION_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/nutrition/recommendation')),
    enabled: !!nutrition.data?.targets,
  });
  const fit = recommendation.data?.available ? recommendation.data : null;
  const knownSex: TLevelSex | null =
    profileSex === 'MALE' || profileSex === 'FEMALE' ? profileSex : null;
  const savedTier = onboarding.plan.portionTier ?? intent?.tier ?? null;
  // Without a stated sex the customer picks a list here; it is not stored anywhere.
  const [listSex, setListSex] = useState<TLevelSex>(
    intent?.sex ?? (savedTier && !LEVELS_BY_SEX.FEMALE.includes(savedTier) ? 'MALE' : 'FEMALE'),
  );
  const sex = knownSex ?? listSex;
  const [picked, setPicked] = useDraft<TCalorieTier | null>('MEAL_PREFERENCES.tier', savedTier);

  const data = options.data;
  const pkg =
    kind === 'PARTIAL'
      ? partialPackageFor(data?.packages ?? [], meals)
      : data?.packages.find((p) => p.kind === kind);
  const prices = pricesForProgram(data, onboarding.plan.programId).filter(
    (p) => p.packageTemplateId === pkg?.id,
  );
  const cards = levelCards(sex, fit).map((l) => ({
    ...l,
    price: lowest(prices.filter((p) => p.portionTier === l.tier).map((p) => p.grossAmount)),
  }));
  // The recommended level is preselected until the customer picks one from this list.
  const tier =
    cards.find((l) => l.tier === picked && l.price)?.tier ??
    cards.find((l) => l.recommended && l.price)?.tier ??
    null;
  const selected = cards.find((l) => l.tier === tier);
  const program = data?.programs.find((p) => p.id === onboarding.plan.programId);

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/meals', {
          body: { packageTemplateId: pkg!.id, portionTier: tier! },
        }),
      ),
    onSuccess: onDone,
  });
  const next = (event: FormEvent) => {
    event.preventDefault();
    screens.next();
  };
  const kindPrice = (k: TKind) =>
    priceFrom(
      lowest(
        (data?.packages ?? []).flatMap((p) => (p.kind === k && p.fromPrice ? [p.fromPrice] : [])),
      ),
    );
  const picture = (illustration: string, count: number) => (
    <SMeals>
      <FoodGroupPicture illustration={illustration} size={44} />
      <span>{count}×</span>
    </SMeals>
  );

  if (screens.key === 'package') {
    const kinds = new Set(data?.packages.map((p) => p.kind));
    return (
      <WizardStep
        screenKey="package"
        eyebrow="Obroci"
        title="Koliko obroka želite dnevno?"
        hint="Kalorije birate na sledećem ekranu, a trajanje na kraju."
        error={
          data && !data.available
            ? data.message
            : options.isError
              ? apiErrorText(options.error)
              : null
        }
        submitDisabled={!kind || !kinds.has(kind)}
        onBack={screens.back}
        onSubmit={next}
      >
        {options.isPending && <p aria-busy="true">Učitavanje ponude…</p>}
        {data?.available && (
          <OptionCards
            legend="Paket"
            value={kind ?? ''}
            onChange={(v) => setKind(v as TKind)}
            options={[
              {
                value: 'FULL_DAY',
                label: 'Celodnevni paket',
                description: 'Doručak, ručak, večera i dve užine.',
                meta: kindPrice('FULL_DAY'),
                visual: picture('plate', 5),
              },
              {
                value: 'PARTIAL',
                label: 'Parcijalni paket',
                description: 'Dva obroka po izboru i jedna užina.',
                meta: kindPrice('PARTIAL'),
                visual: picture('bowl', 3),
              },
            ].filter((o) => kinds.has(o.value as TKind))}
          />
        )}
      </WizardStep>
    );
  }

  if (screens.key === 'meals') {
    return (
      <WizardStep
        screenKey="meals"
        title="Koja dva obroka želite?"
        hint="Izaberite dva od tri; užina je uključena."
        error={meals.length === 2 && !pkg ? 'Ova kombinacija trenutno nije u ponudi.' : null}
        submitDisabled={!pkg}
        onBack={screens.back}
        onSubmit={next}
      >
        <ChoiceTiles
          legend="Obroci u paketu"
          size="lg"
          options={PARTIAL_MEALS.map((m) => ({
            value: m,
            label: PARTIAL_MEAL_LABELS[m],
            illustration: SLOT_ILLUSTRATIONS[m],
          }))}
          selected={meals}
          // A third choice replaces the older of the two.
          onChange={(v) => {
            const added = v.filter((m) => !meals.includes(m as TPartialMeal));
            const kept = meals.filter((m) => v.includes(m));
            setMeals([...kept, ...(added as TPartialMeal[])].slice(-2));
          }}
        />
      </WizardStep>
    );
  }

  return (
    <WizardStep
      screenKey="level"
      title="Koji paket vam odgovara?"
      hint={
        fit?.targetKcal && fit.maintenanceKcal
          ? `Prema visini, težini i godinama trošite oko ${fit.maintenanceKcal.toLocaleString('sr-RS')} kcal dnevno, a za vaš cilj vam treba oko ${fit.targetKcal.toLocaleString('sr-RS')} kcal.`
          : 'Unesite visinu, težinu i godine u prvom koraku i označićemo paket koji vam odgovara.'
      }
      error={save.isError ? apiErrorText(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!tier || !pkg}
      onBack={screens.back}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      {!knownSex && (
        <ChoiceTiles
          legend="Prikaži pakete"
          multiple={false}
          options={[
            { value: 'FEMALE', label: 'Za žene', illustration: 'personFemale' },
            { value: 'MALE', label: 'Za muškarce', illustration: 'personMale' },
          ]}
          selected={[sex]}
          onChange={([v]) => v && setListSex(v as TLevelSex)}
        />
      )}
      <OptionCards
        legend="Kalorije dnevno"
        value={tier ?? ''}
        onChange={(v) => setPicked(v as TCalorieTier)}
        options={cards.map((l, i) => {
          const planned = pkg && plannedNutrition(l.tier, pkg.slots, program);
          return {
            value: l.tier,
            label: l.label,
            badge: l.recommended ? 'Preporuka za vas' : undefined,
            disabled: !l.price,
            meta: priceFrom(l.price),
            visual: <FoodIllustration name="bowl" size={30 + i * 7} />,
            description: l.price ? (
              <>
                {l.effectLabel}
                {l.difference && ` · ${l.difference}`}
                {planned && (
                  <>
                    <br />
                    {kind === 'PARTIAL' && `Ovi obroci: oko ${planned.kcal} kcal. `}
                    {macrosText(planned)}
                  </>
                )}
              </>
            ) : (
              'Trenutno nije u ponudi.'
            ),
          };
        })}
      />
      {selected?.notAdvised && (
        <Alert tone="warning" title="Ovaj paket vam ne preporučujemo">
          Ima manje energije nego što je za vas bezbedno bez nadzora stručnjaka. Izaberite veći
          paket ili se posavetujte sa lekarom.
        </Alert>
      )}
      <SNote>Vrednosti su procena i nisu medicinski savet. Cena „od“ je za najkraći plan.</SNote>
    </WizardStep>
  );
};
