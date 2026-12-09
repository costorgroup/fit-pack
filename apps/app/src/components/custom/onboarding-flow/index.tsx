'use client';

import { type TOnboarding, unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert, BrandLogo, Button, Icon, Modal, Spinner } from '@fitpack/ui-web';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useState } from 'react';
import { api } from '@/lib/api';
import { ONBOARDING_KEY, type TStepProps } from '@/lib/plan';
import { useHousehold } from '@/lib/household';
import { ME_QUERY_KEY } from '@/lib/session';
import { AddressStep } from '../address-step';
import { AllergenStep } from '../allergen-step';
import { DeliveryModeStep } from '../delivery-mode-step';
import { DeliveryWindowStep } from '../delivery-window-step';
import { FoodPreferencesStep } from '../food-preferences-step';
import { MealPlanStep } from '../meal-plan-step';
import { PlanDurationStep } from '../plan-duration-step';
import { PlanReviewStep } from '../plan-review-step';
import { ProfileStep } from '../profile-step';
import { CompletedScreen } from './completed';
import { COMPLETE, SECTIONS } from './data';
import {
  SBody,
  SBrandRow,
  SCenter,
  SExit,
  SFor,
  SMarker,
  SMobileStep,
  SPage,
  SProgress,
  SSegment,
  SStep,
  SStepButton,
  SSteps,
  STop,
  STopInner,
} from './styles';
import type { TPosition, TSectionState } from './types';

const STEP_COMPONENTS: Record<string, (props: TStepProps) => ReactNode> = {
  PROFILE: ProfileStep,
  ADDRESS: AddressStep,
  PREFERENCES: FoodPreferencesStep,
  ALLERGEN_SAFETY: AllergenStep,
  MEAL_PREFERENCES: MealPlanStep,
  DELIVERY_MODE: DeliveryModeStep,
  DELIVERY_WINDOW: DeliveryWindowStep,
  PACKAGE_SELECTION: PlanDurationStep,
  REVIEW: PlanReviewStep,
};

/**
 * Distraction-free onboarding (spec §6.3): one short question per screen, a section stepper
 * and progress on top, back/continue pinned at the bottom. Each step is saved on the server,
 * so leaving and coming back (on any device) resumes after the last finished step.
 */
export const OnboardingFlow = ({ companyName }: { companyName: string }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const onboarding = useQuery({
    queryKey: ONBOARDING_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/onboarding')),
  });
  const [position, setPosition] = useState<TPosition | null>(null);
  const [progress, setProgress] = useState({ index: 0, count: 1 });
  const [exitOpen, setExitOpen] = useState(false);
  const household = useHousehold();
  const onProgress = useCallback(
    (index: number, count: number) =>
      setProgress((p) => (p.index === index && p.count === count ? p : { index, count })),
    [],
  );

  if (onboarding.isPending) {
    return (
      <SPage>
        <SCenter aria-busy="true">
          <Spinner />
        </SCenter>
      </SPage>
    );
  }
  if (onboarding.isError || !onboarding.data) {
    return (
      <SPage>
        <SCenter>
          <Alert tone="danger">{t('common.errorGeneric')}</Alert>
        </SCenter>
      </SPage>
    );
  }

  const data = onboarding.data;
  const order: string[] = data.steps.map((s) => s.step);
  // NOT_STARTED begins at the first step; COMPLETE shows the summary.
  const serverStep = data.state === 'NOT_STARTED' ? order[0]! : data.state;
  const active = position?.step ?? serverStep;
  const activeIndex = order.indexOf(active);
  const completed = new Set<string>(data.steps.filter((s) => s.completed).map((s) => s.step));

  const goTo = (step: string, entry: TPosition['entry'] = 'start') => {
    setProgress({ index: 0, count: 1 });
    setPosition({ step, entry });
  };

  // After a save, walk forward one step (never past the first unfinished one).
  const onDone = (next: TOnboarding) => {
    queryClient.setQueryData(ONBOARDING_KEY, next);
    void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ['me', 'plan-options'] });
    void queryClient.invalidateQueries({ queryKey: ['me', 'menu'] });
    const firstOpen =
      next.state === COMPLETE ? order.length : Math.max(0, order.indexOf(next.state));
    const target = Math.min(activeIndex + 1, firstOpen);
    if (target >= order.length) setPosition(null);
    else goTo(order[target]!);
  };

  const sectionIndex = SECTIONS.findIndex((s) => s.steps.includes(active));
  const sectionState = (i: number): TSectionState => {
    if (active === COMPLETE) return 'done';
    if (i === sectionIndex) return 'current';
    return SECTIONS[i]!.steps.every((s) => completed.has(s)) ? 'done' : 'upcoming';
  };
  const sectionFill = (i: number) => {
    const state = sectionState(i);
    if (state === 'done') return 1;
    if (state === 'upcoming') return 0;
    const section = SECTIONS[i]!;
    const within = section.steps.indexOf(active);
    return Math.max(
      0.06,
      (within + (progress.index + 0.5) / progress.count) / section.steps.length,
    );
  };

  const Step = STEP_COMPONENTS[active];
  const stepProps: TStepProps = {
    onboarding: data,
    onDone,
    entry: position?.entry ?? 'start',
    onExit: activeIndex > 0 ? () => goTo(order[activeIndex - 1]!, 'end') : undefined,
    onProgress,
  };
  const current = SECTIONS[sectionIndex];

  return (
    <SPage>
      <STop>
        <STopInner>
          <SBrandRow>
            <BrandLogo companyName={companyName} size="sm" />
            {household.active && !household.active.isOwner && (
              <SFor>Plan za: {household.active.displayName ?? 'člana domaćinstva'}</SFor>
            )}
          </SBrandRow>
          <nav aria-label="Koraci podešavanja">
            <SSteps>
              {SECTIONS.map((section, i) => {
                const state = sectionState(i);
                return (
                  <SStep key={section.key} $state={state}>
                    <SStepButton
                      type="button"
                      $state={state}
                      disabled={state !== 'done' || active === COMPLETE}
                      aria-current={state === 'current' ? 'step' : undefined}
                      onClick={() => goTo(section.steps[0]!)}
                    >
                      <SMarker $state={state} aria-hidden="true">
                        {state === 'done' ? <Icon name="check" size={14} strokeWidth={3} /> : i + 1}
                      </SMarker>
                      {section.label}
                    </SStepButton>
                  </SStep>
                );
              })}
            </SSteps>
            <SMobileStep>
              {current ? (
                <>
                  <span>
                    Korak {sectionIndex + 1} od {SECTIONS.length}
                  </span>
                  <strong>{current.label}</strong>
                </>
              ) : (
                <strong>Gotovo</strong>
              )}
            </SMobileStep>
          </nav>
          <SExit type="button" aria-label="Prekini podešavanje" onClick={() => setExitOpen(true)}>
            <Icon name="close" size={22} />
          </SExit>
        </STopInner>
        <SProgress
          role="progressbar"
          aria-label="Napredak"
          aria-valuemin={0}
          aria-valuemax={SECTIONS.length}
          aria-valuenow={SECTIONS.filter((_, i) => sectionState(i) === 'done').length}
        >
          {SECTIONS.map((section, i) => (
            <SSegment key={section.key} $fill={sectionFill(i)} />
          ))}
        </SProgress>
      </STop>

      <SBody id="main">
        {Step ? (
          <Step key={`${active}:${position?.entry ?? 'start'}`} {...stepProps} />
        ) : (
          <CompletedScreen
            quoteId={data.plan.quoteId}
            onBack={() => goTo(order[order.length - 1]!, 'end')}
          />
        )}
      </SBody>

      <Modal
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        role="alertdialog"
        size="sm"
        title="Prekinuti podešavanje?"
        description="Završeni koraci su sačuvani. Kad se vratite, nastavljate tamo gde ste stali; odgovori sa trenutnog ekrana se ne čuvaju."
        actions={
          <>
            <Button variant="secondary" onClick={() => setExitOpen(false)} data-autofocus>
              Nastavi podešavanje
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                router.push(
                  household.active && !household.active.isOwner ? '/household' : '/dashboard',
                )
              }
            >
              Izađi
            </Button>
          </>
        }
      />
    </SPage>
  );
};
