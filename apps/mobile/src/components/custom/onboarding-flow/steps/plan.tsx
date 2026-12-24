import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import {
  pricesForProgram,
  DELIVERY_MODE_HINTS,
  DELIVERY_MODE_ILLUSTRATIONS,
  levelCards,
  LEVELS_BY_SEX,
  macrosText,
  PARTIAL_MEAL_LABELS,
  PARTIAL_MEALS,
  partialMealsOf,
  partialPackageFor,
  periodsForPlan,
  planChoices,
  plannedNutrition,
  SLOT_ILLUSTRATIONS,
  type TCalorieTier,
  type TDeliveryMode,
  type TLevelSex,
  type TOfferedDeliveryMode,
  type TPartialMeal,
  windowIllustration,
} from '@fitpack/contracts';
import { Alert, Button, FoodGroupPicture, Input } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ChoiceTiles } from '../../choice-tiles';
import { OptionCards } from '../../option-cards';
import { QuoteSummary } from '../../quote-summary';
import { WizardStep } from '../../wizard-step';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useNutrition, useRecommendation } from '@/lib/nutrition';
import { priceFrom, usePlanOptions } from '@/lib/plan';
import type { TStepProps } from '../types';
import { useDraft, useScreens } from '../use-screens';

type TKind = 'FULL_DAY' | 'PARTIAL';
const SCREENS_FULL = ['package', 'level'] as const;
const SCREENS_PARTIAL = ['package', 'meals', 'level'] as const;
const lowestOf = (amounts: string[]) =>
  [...amounts].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0];
const SGroupTitle = styled.Text(({ theme }) => ({
  ...theme.typography.display.semibold,
  fontSize: theme.typography.sizesNumber.md,
  color: theme.colors.text.primary,
}));
const SNote = styled.Text(({ theme }) => ({
  ...theme.typography.fonts.regular,
  fontSize: theme.typography.sizesNumber.sm,
  color: theme.colors.text.secondary,
  textAlign: 'center',
}));
const SGroup = styled(View)(({ theme }) => ({ gap: theme.spacingNumber[3] }));
const SCount = styled.Text(({ theme }) => ({
  position: 'absolute',
  right: -8,
  bottom: -6,
  minWidth: 26,
  paddingHorizontal: 6,
  borderRadius: 999,
  overflow: 'hidden',
  textAlign: 'center',
  backgroundColor: theme.colors.accent.solid,
  color: theme.colors.accent.onSolid,
  ...theme.typography.numeric.medium,
  fontSize: 12,
}));

/** Waits for the offer, so the saved package opens on the right screens. */
export const MealStep = (props: TStepProps) => {
  const options = usePlanOptions();
  const nutrition = useNutrition();
  const saved = options.data?.packages.find(
    (p) => p.id === props.onboarding.plan.packageTemplateId,
  );
  return (
    <MealFlow
      key={options.isPending || nutrition.isPending ? 'loading' : 'ready'}
      {...props}
      savedKind={(saved?.kind as TKind | undefined) ?? null}
      savedMeals={partialMealsOf(saved)}
      profileSex={nutrition.data?.profile?.sex ?? null}
    />
  );
};

/** Full day or two meals and a snack, which two, then the calorie level (ADR 038). */
const MealFlow = ({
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
  const [kind, setKind] = useDraft<TKind | null>('MEAL_PREFERENCES.kind', savedKind);
  const [meals, setMeals] = useDraft<TPartialMeal[]>('MEAL_PREFERENCES.meals', savedMeals);
  const screens = useScreens<'package' | 'meals' | 'level'>(
    kind === 'PARTIAL' ? SCREENS_PARTIAL : SCREENS_FULL,
    props,
  );
  const options = usePlanOptions();
  const nutrition = useNutrition();
  const recommendation = useRecommendation(!!nutrition.data?.targets);
  const fit = recommendation.data?.available ? recommendation.data : null;
  const knownSex: TLevelSex | null =
    profileSex === 'MALE' || profileSex === 'FEMALE' ? profileSex : null;
  const savedTier = onboarding.plan.portionTier;
  // Without a stated sex the customer picks a list here; it is not stored anywhere.
  const [listSex, setListSex] = useState<TLevelSex>(
    savedTier && !LEVELS_BY_SEX.FEMALE.includes(savedTier) ? 'MALE' : 'FEMALE',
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
    price: lowestOf(prices.filter((p) => p.portionTier === l.tier).map((p) => p.grossAmount)),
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
  const kindPrice = (k: TKind) =>
    priceFrom(
      lowestOf(
        (data?.packages ?? []).flatMap((p) => (p.kind === k && p.fromPrice ? [p.fromPrice] : [])),
      ),
    );
  const picture = (illustration: string, count: number) => (
    <>
      <FoodGroupPicture illustration={illustration} size={42} />
      <SCount>{count}×</SCount>
    </>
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
              ? errorMessage(options.error)
              : null
        }
        submitDisabled={!kind || !kinds.has(kind)}
        onBack={screens.back}
        onSubmit={screens.next}
      >
        {data?.available ? (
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
        ) : null}
      </WizardStep>
    );
  }
  if (screens.key === 'meals')
    return (
      <WizardStep
        screenKey="meals"
        title="Koja dva obroka želite?"
        hint="Izaberite dva od tri; užina je uključena."
        error={meals.length === 2 && !pkg ? 'Ova kombinacija trenutno nije u ponudi.' : null}
        submitDisabled={!pkg}
        onBack={screens.back}
        onSubmit={screens.next}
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
            const added = v.filter((m) => !meals.includes(m as TPartialMeal)) as TPartialMeal[];
            setMeals([...meals.filter((m) => v.includes(m)), ...added].slice(-2));
          }}
        />
      </WizardStep>
    );
  return (
    <WizardStep
      screenKey="level"
      title="Koji paket vam odgovara?"
      hint={
        fit?.targetKcal && fit.maintenanceKcal
          ? `Prema visini, težini i godinama trošite oko ${fit.maintenanceKcal.toLocaleString('sr-RS')} kcal dnevno, a za vaš cilj vam treba oko ${fit.targetKcal.toLocaleString('sr-RS')} kcal.`
          : 'Unesite visinu, težinu i godine u prvom koraku i označićemo paket koji vam odgovara.'
      }
      error={save.isError ? errorMessage(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!tier || !pkg}
      onBack={screens.back}
      onSubmit={() => save.mutate()}
    >
      {knownSex ? null : (
        <ChoiceTiles
          legend="Prikaži pakete"
          multiple={false}
          size="lg"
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
          const planned = pkg ? plannedNutrition(l.tier, pkg.slots, program) : null;
          return {
            value: l.tier,
            label: l.label,
            badge: l.recommended ? 'Preporuka za vas' : undefined,
            disabled: !l.price,
            meta: priceFrom(l.price),
            visual: <FoodGroupPicture illustration="bowl" size={28 + i * 6} />,
            description: l.price
              ? [
                  [l.effectLabel, l.difference].filter(Boolean).join(' · '),
                  kind === 'PARTIAL' && planned ? `Ovi obroci: oko ${planned.kcal} kcal.` : null,
                  planned ? macrosText(planned) : null,
                ]
                  .filter(Boolean)
                  .join('\n')
              : 'Trenutno nije u ponudi.',
          };
        })}
      />
      {selected?.notAdvised ? (
        <Alert
          tone="warning"
          title="Ovaj paket vam ne preporučujemo"
          message="Ima manje energije nego što je za vas bezbedno bez nadzora stručnjaka. Izaberite veći paket ili se posavetujte sa lekarom."
        />
      ) : null}
      <SNote>Vrednosti su procena i nisu medicinski savet. Cena „od“ je za najkraći plan.</SNote>
    </WizardStep>
  );
};

/** Delivery mode, then one screen per delivery period for its two-hour window. */
export const DeliveryModeStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['mode'] as const, props);
  const options = usePlanOptions();
  const plan = onboarding.plan;
  const [mode, setMode] = useDraft<string>('DELIVERY_MODE.mode', plan.deliveryMode ?? '');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/delivery-mode', {
          body: { deliveryMode: mode as TOfferedDeliveryMode },
        }),
      ),
    onSuccess: onDone,
  });
  const data = options.data;
  const forPlan = (m: string) =>
    pricesForProgram(data, plan.programId).filter(
      (p) =>
        p.packageTemplateId === plan.packageTemplateId &&
        p.portionTier === plan.portionTier &&
        p.deliveryMode === m,
    );
  const lowest = (m: string) =>
    forPlan(m)
      .map((p) => p.grossAmount)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0];
  return (
    <WizardStep
      screenKey={screens.key}
      eyebrow="Dostava"
      title="Kako da vam dostavljamo?"
      hint="Cene su orijentacione; konačan iznos vidite u pregledu."
      error={
        save.isError ? errorMessage(save.error) : data && !data.available ? data.message : null
      }
      submitting={save.isPending}
      submitDisabled={!mode}
      onBack={screens.back}
      onSubmit={() => save.mutate()}
    >
      {data?.available ? (
        <OptionCards
          legend="Kako želite dostavu?"
          value={mode}
          onChange={setMode}
          options={data.modes.map((m) => {
            const available = m.available && forPlan(m.mode).length > 0;
            return {
              value: m.mode,
              label: m.label,
              disabled: !available,
              illustration: DELIVERY_MODE_ILLUSTRATIONS[m.mode] ?? 'truck',
              description: available
                ? `${m.description || DELIVERY_MODE_HINTS[m.mode as TDeliveryMode]} ${m.storageNote}`.trim()
                : (m.unavailableReason ?? 'Nije dostupno za izabrani paket.'),
              meta: available ? priceFrom(lowest(m.mode)) : undefined,
            };
          })}
        />
      ) : null}
    </WizardStep>
  );
};

export const WindowStep = (props: TStepProps) => {
  const options = usePlanOptions();
  if (!options.data) return null;
  return <WindowFlow {...props} />;
};

const WindowFlow = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const options = usePlanOptions();
  const plan = onboarding.plan;
  const [windows, setWindows] = useDraft<Record<string, string>>(
    'DELIVERY_WINDOW.windows',
    plan.windows ?? {},
  );
  const pkg = options.data?.packages.find((p) => p.id === plan.packageTemplateId);
  const labels = new Map(pkg?.slots.map((s) => [s.code, s.label]) ?? []);
  const periods = periodsForPlan(
    options.data?.periods ?? [],
    pkg?.slots.map((s) => s.code) ?? [],
    plan.deliveryMode,
  );
  const screens = useScreens(periods.length ? periods.map((p) => p.id) : ['none'], props);
  const period = periods.find((p) => p.id === screens.key);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/onboarding/steps/delivery-windows', {
          body: { windows: Object.fromEntries(periods.map((p) => [p.id, windows[p.id] ?? ''])) },
        }),
      ),
    onSuccess: onDone,
  });
  if (!period)
    return (
      <WizardStep
        screenKey="none"
        title="Termin dostave"
        submitDisabled
        onBack={screens.back}
        onSubmit={() => undefined}
      >
        <Alert tone="warning" message="Za izabrani način dostave trenutno nema termina." />
      </WizardStep>
    );
  const meals = period.slotCodes
    .filter((c) => labels.has(c))
    .map((c) => labels.get(c))
    .join(', ');
  return (
    <WizardStep
      screenKey={period.id}
      eyebrow={periods.length > 1 ? `Dostava ${screens.index + 1} od ${periods.length}` : 'Dostava'}
      title={
        periods.length > 1
          ? `Kada da stigne ${period.name.toLowerCase()}?`
          : 'Kada vam odgovara dostava?'
      }
      hint={`${meals ? `${meals}. ` : ''}Okvir od dva sata; tačno vreme ne garantujemo.`}
      error={screens.isLast && save.isError ? errorMessage(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!windows[period.id]}
      onBack={screens.back}
      onSubmit={() => (screens.isLast ? save.mutate() : screens.next())}
    >
      <ChoiceTiles
        legend={period.name}
        multiple={false}
        size="lg"
        options={period.windows.map((w) => ({
          value: w.id,
          label: w.label,
          illustration: windowIllustration(w.label),
          caption: w.weekdays.length < 7 ? 'Ne važi svim danima' : undefined,
        }))}
        selected={windows[period.id] ? [windows[period.id]!] : []}
        onChange={([id]) => id && setWindows({ ...windows, [period.id]: id })}
      />
    </WizardStep>
  );
};

/** A test day, or a weekly or three-week subscription without or with weekends (ADR 038). */
export const DurationStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['duration'] as const, props);
  const options = usePlanOptions();
  const plan = onboarding.plan;
  const [picked, setPicked] = useDraft(
    'PACKAGE_SELECTION.choice',
    `${plan.durationId}:${plan.daysPerWeek}`,
  );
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
    choices.find((c) => c.durationId === picked.split(':')[0] && c.label === '1 dan');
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
    onSuccess: onDone,
  });
  return (
    <WizardStep
      screenKey={screens.key}
      eyebrow="Paket"
      title="Koliko dugo?"
      hint="Cena važi za ovaj period; sledeći se plaća po ceni važećoj u trenutku obnove. Pauza pre roka ne troši dan."
      error={save.isError ? errorMessage(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!choice}
      submitLabel="Izračunaj ponudu"
      onBack={screens.back}
      onSubmit={() => save.mutate()}
    >
      {options.data && groups.length === 0 ? (
        <Alert tone="info" message="Za izabrani paket trenutno nema cena." />
      ) : null}
      {groups.map((g) => (
        <SGroup key={g.key}>
          <SGroupTitle accessibilityRole="header">
            {g.hint ? `${g.title} — ${g.hint}` : g.title}
          </SGroupTitle>
          <OptionCards
            legend={g.title}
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
        </SGroup>
      ))}
      {promoOpen ? (
        <Input
          label="Promo kod"
          value={promo}
          autoCapitalize="characters"
          onChangeText={(v) => setPromo(v.toUpperCase())}
          maxLength={32}
        />
      ) : (
        <Button label="Imate promo kod?" variant="ghost" onPress={() => setPromoOpen(true)} />
      )}
    </WizardStep>
  );
};

/** Server quote for the saved plan; confirming opens checkout. */
export const ReviewStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['review'] as const, props);
  const router = useRouter();
  const quote = useQuery({
    queryKey: ['me', 'onboarding', 'quote', onboarding.plan],
    queryFn: () => unwrap(api.POST('/v1/me/onboarding/quote')),
    staleTime: Infinity,
    retry: false,
  });
  const confirm = useMutation({
    mutationFn: () =>
      unwrap(api.PUT('/v1/me/onboarding/steps/review', { body: { quoteId: quote.data!.id } })),
    onSuccess: (next) => {
      onDone(next);
      router.push({ pathname: '/checkout', params: { quote: quote.data!.id } });
    },
  });
  return (
    <WizardStep
      screenKey={screens.key}
      eyebrow="Skoro gotovo"
      title="Pregled i cena"
      hint="Iznos računa server iz objavljenog cenovnika."
      illustration="receipt"
      error={
        confirm.isError
          ? errorMessage(confirm.error)
          : quote.isError
            ? errorMessage(quote.error)
            : null
      }
      submitLabel="Potvrdi i plati"
      submitting={confirm.isPending}
      submitDisabled={!quote.data?.canProceedToCheckout}
      onBack={screens.back}
      onSubmit={() => confirm.mutate()}
    >
      {quote.data ? <QuoteSummary quote={quote.data} /> : null}
    </WizardStep>
  );
};
