'use client';

import { unwrap } from '@fitpack/api-client';
import {
  DELIVERY_MODE_HINTS,
  type TDeliveryMode,
  type TOfferedDeliveryMode,
} from '@fitpack/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { priceFrom, type TStepProps, usePlanOptions } from '@/lib/plan';
import { useScreens } from '@/lib/wizard';
import { DELIVERY_MODE_ILLUSTRATIONS } from '../onboarding-flow/illustration-map';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';

const SCREENS = ['mode'] as const;

/** Delivery mode with server-decided availability and price difference (spec §11). */
export const DeliveryModeStep = (props: TStepProps) => {
  const { onboarding, onDone } = props;
  const screens = useScreens(SCREENS, props);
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
      screenKey="mode"
      eyebrow="Dostava"
      title="Kako da vam dostavljamo?"
      hint="Cene su orijentacione (najkraće trajanje); konačan iznos vidite u pregledu."
      error={
        save.isError ? apiErrorText(save.error) : data && !data.available ? data.message : null
      }
      submitting={save.isPending}
      submitDisabled={!mode}
      onBack={screens.back}
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      {data?.available && (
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
      )}
    </WizardStep>
  );
};
