import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import {
  DAYS_PER_WEEK_SHORT,
  DELIVERY_MODE_HINTS,
  DELIVERY_MODE_ILLUSTRATIONS,
  fitText,
  periodsForPlan,
  PORTION_DESCRIPTIONS,
  PORTION_TIER_LABELS,
  SLOT_ILLUSTRATIONS,
  type TDeliveryMode,
  type TOfferedDeliveryMode,
  type TPortionTier,
  WEEKDAY_RANGE,
  windowIllustration,
} from '@fitpack/contracts';
import { Alert, Button, FoodGroupPicture, Input } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ChoiceTiles } from '../../choice-tiles';
import { OptionCards } from '../../option-cards';
import { QuoteSummary } from '../../quote-summary';
import { WizardStep } from '../../wizard-step';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useNutrition, useRecommendation } from '@/lib/nutrition';
import { priceFrom, usePlanOptions } from '@/lib/plan';
import type { TStepProps } from '../types';
import { useScreens } from '../use-screens';

type TDays = 5 | 7;
/** Weekdays only, or every day (ADR 026). */
const DAYS: TDays[] = [5, 7];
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

/** Package (with a calorie-based recommendation), portion size and days per week. */
export const MealStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['package', 'portion', 'days'] as const, props);
  const options = usePlanOptions();
  const nutrition = useNutrition();
  const recommendation = useRecommendation(!!nutrition.data?.targets);
  const [packageId, setPackageId] = useState(onboarding.plan.packageTemplateId ?? '');
  const [tier, setTier] = useState<TPortionTier>(onboarding.plan.portionTier ?? 'STANDARD');
  const [days, setDays] = useState<TDays>((onboarding.plan.daysPerWeek as TDays | null) ?? 5);
  const fit = recommendation.data?.available ? recommendation.data : null;
  const recommended = fit?.recommended ?? null;
  const fitFor = (pkg: string, t: TPortionTier) =>
    fit?.options.find((o) => o.packageTemplateId === pkg && o.portionTier === t);
  useEffect(() => {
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

  if (screens.key === 'package')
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
        error={
          data && !data.available
            ? data.message
            : options.isError
              ? errorMessage(options.error)
              : null
        }
        submitDisabled={!packageId}
        onBack={screens.back}
        onSubmit={screens.next}
      >
        {data?.available ? (
          <OptionCards
            legend="Paket"
            value={packageId}
            onChange={(id) => {
              setPackageId(id);
              if (!data.prices.some((p) => p.packageTemplateId === id && p.portionTier === tier))
                setTier('STANDARD');
            }}
            options={data.packages.map((p) => ({
              value: p.id,
              label: p.name,
              badge: recommended?.packageTemplateId === p.id ? 'Preporuka za vas' : undefined,
              description: [
                p.slots.map((s) => s.label).join(' · '),
                fitText(fitFor(p.id, 'STANDARD')),
              ]
                .filter(Boolean)
                .join(' — '),
              meta: priceFrom(p.fromPrice),
              visual: (
                <>
                  <FoodGroupPicture
                    illustration={
                      p.slots.length === 1
                        ? (SLOT_ILLUSTRATIONS[p.slots[0]!.code] ?? 'bowl')
                        : 'plate'
                    }
                    size={42}
                  />
                  <SCount>{p.slots.length}×</SCount>
                </>
              ),
            }))}
          />
        ) : null}
      </WizardStep>
    );
  if (screens.key === 'portion')
    return (
      <WizardStep
        screenKey="portion"
        title="Kolika porcija vam odgovara?"
        hint="Velika porcija ima više svega, za aktivnije dane."
        submitDisabled={!hasTier(tier)}
        onBack={screens.back}
        onSubmit={screens.next}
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
              hasTier(t) ? PORTION_DESCRIPTIONS[t] : 'Za ovaj paket trenutno nije u ponudi.',
              fitText(fitFor(packageId, t)),
            ]
              .filter(Boolean)
              .join(' '),
            disabled: !hasTier(t),
            visual: <FoodGroupPicture illustration="bowl" size={t === 'STANDARD' ? 32 : 48} />,
          }))}
        />
      </WizardStep>
    );
  return (
    <WizardStep
      screenKey="days"
      title="Samo radnim danima ili i vikendom?"
      hint="Kuhinja kuva svakog dana. Izaberite da li obroke primate samo od ponedeljka do petka ili i vikendom."
      illustration="calendar"
      error={save.isError ? errorMessage(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!hasDays(days)}
      onBack={screens.back}
      onSubmit={() => save.mutate()}
    >
      <OptionCards
        legend="Dani sa obrocima"
        value={String(days)}
        onChange={(v) => setDays(Number(v) as TDays)}
        options={DAYS.map((d) => ({
          value: String(d),
          label: DAYS_PER_WEEK_SHORT[d],
          description: WEEKDAY_RANGE[d],
          disabled: !hasDays(d),
        }))}
      />
    </WizardStep>
  );
};

/** Delivery mode, then one screen per delivery period for its two-hour window. */
export const DeliveryModeStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['mode'] as const, props);
  const options = usePlanOptions();
  const plan = onboarding.plan;
  const [mode, setMode] = useState<string>(plan.deliveryMode ?? '');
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
    (data?.prices ?? []).filter(
      (p) =>
        p.packageTemplateId === plan.packageTemplateId &&
        p.portionTier === plan.portionTier &&
        p.daysPerWeek === plan.daysPerWeek &&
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
  const [windows, setWindows] = useState<Record<string, string>>(plan.windows ?? {});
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

/** Number of meal days (+ optional promo code). */
export const DurationStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(['duration'] as const, props);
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
  const perDay = (d: (typeof durations)[number]) => Number(priceFor(d.id)) / daysFor(d.id);
  // ADR 029: 7 or 21 days follow the weekdays/every-day choice; the trial is one day, once.
  const describe = (d: (typeof durations)[number]) =>
    d.isTrial
      ? 'Jedan dan sa obrocima, bez pretplate. Jednom po kupcu.'
      : `${daysFor(d.id)} dana sa obrocima, ${plan.daysPerWeek === 7 ? 'i vikendom' : 'radnim danima'}`;
  const cheapest = durations.length > 1 ? Math.min(...durations.map(perDay)) : null;
  return (
    <WizardStep
      screenKey={screens.key}
      eyebrow="Paket"
      title="Koliko dugo?"
      hint="Cena važi za ovaj period; sledeći se plaća po ceni važećoj u trenutku obnove. Pauza pre roka ne troši dan."
      error={save.isError ? errorMessage(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!durationId}
      submitLabel="Izračunaj ponudu"
      onBack={screens.back}
      onSubmit={() => save.mutate()}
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
          illustration: d.isTrial ? 'gift' : 'calendar',
          badge:
            cheapest !== null &&
            durations.filter((x) => perDay(x) === cheapest).length === 1 &&
            perDay(d) === cheapest
              ? 'Najpovoljnije po danu'
              : undefined,
        }))}
      />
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
