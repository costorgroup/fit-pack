'use client';

import { unwrap } from '@fitpack/api-client';
import { periodsForPlan } from '@fitpack/contracts';
import { Alert, Skeleton } from '@fitpack/ui-web';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { type TStepProps, usePlanOptions } from '@/lib/plan';
import { useDraft, useScreens } from '@/lib/wizard';
import { ChoiceTiles } from '../choice-tiles';
import { windowIllustration } from '../onboarding-flow/illustration-map';
import { WizardStep } from '../wizard-step';

const ALL_DAYS = 7;

/** One screen per delivery period: a two-hour window, not an exact arrival time. */
export const DeliveryWindowStep = (props: TStepProps) => {
  const options = usePlanOptions();
  if (!options.data) return <Skeleton height={320} />;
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
  const screens = useScreens(periods.length > 0 ? periods.map((p) => p.id) : ['none'], props);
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

  if (!period) {
    return (
      <WizardStep
        screenKey="none"
        title="Termin dostave"
        submitDisabled
        onBack={screens.back}
        onSubmit={(e) => e.preventDefault()}
      >
        <Alert tone="warning">Za izabrani način dostave trenutno nema termina.</Alert>
      </WizardStep>
    );
  }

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
      hint={`${meals ? `${meals}. ` : ''}Birate okvir od dva sata; trudimo se da stignemo u njemu, tačno vreme ne garantujemo.`}
      wide
      error={screens.isLast && save.isError ? apiErrorText(save.error) : null}
      submitting={save.isPending}
      submitDisabled={!windows[period.id]}
      onBack={screens.back}
      onSubmit={(e) => {
        e.preventDefault();
        if (screens.isLast) save.mutate();
        else screens.next();
      }}
    >
      <ChoiceTiles
        legend={`${period.name}${meals ? ` — ${meals}` : ''}`}
        hideLegend
        multiple={false}
        size="lg"
        options={period.windows.map((w) => ({
          value: w.id,
          label: w.label,
          illustration: windowIllustration(w.label),
          caption: w.weekdays.length < ALL_DAYS ? 'Ne važi svim danima' : undefined,
        }))}
        selected={windows[period.id] ? [windows[period.id]!] : []}
        onChange={([id]) => id && setWindows({ ...windows, [period.id]: id })}
      />
    </WizardStep>
  );
};
