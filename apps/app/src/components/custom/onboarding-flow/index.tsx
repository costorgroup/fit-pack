'use client';

import { type TOnboarding, unwrap } from '@fitpack/api-client';
import {
  askedSteps,
  ONBOARDING_SCREENS,
  onboardingScreenLabel,
  sectionProgress,
} from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, BrandLogo, Button, Icon, Modal, Spinner } from '@fitpack/ui-web';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useState } from 'react';
import { api } from '@/lib/api';
import { ONBOARDING_KEY, type TStepProps } from '@/lib/plan';
import { useHousehold } from '@/lib/household';
import { ME_QUERY_KEY } from '@/lib/session';
import { createDrafts, DraftsContext } from '@/lib/wizard';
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
import { StepsTree } from './steps-tree';
import {
  SBody,
  SCenter,
  SExit,
  SFor,
  SMobileBar,
  SMobileStep,
  SPage,
  SPanel,
  SPanelFoot,
  SPanelNav,
  SProgress,
  SSegment,
  STotal,
  STreeCard,
} from './styles';
import type { TOpenStep, TPosition, TReport, TTreeSection } from './types';
import { useAnswers } from './use-answers';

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
 * Distraction-free onboarding (spec §6.3): sections and their screens on the left, one short
 * question at a time on the right, back/continue pinned at the bottom. Each step is saved on the
 * server, so leaving and coming back (on any device) resumes after the last finished step.
 * Finished parts stay finished when the customer goes back, and answers stay filled in.
 */
export const OnboardingFlow = ({ companyName }: { companyName: string }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const onboarding = useQuery({
    queryKey: ONBOARDING_KEY,
    queryFn: () => unwrap(api.GET('/v1/me/onboarding')),
  });
  const [drafts] = useState(createDrafts);
  const [position, setPosition] = useState<TPosition | null>(null);
  const [open, setOpen] = useState<TOpenStep | null>(null);
  // Screens seen in this visit, per step.
  const [seen, setSeen] = useState<Record<string, string[]>>({});
  // Screens each step really has; an answer can add some to the usual ones.
  const [lists, setLists] = useState<Record<string, string[]>>({});
  const [exitOpen, setExitOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const household = useHousehold();
  const answers = useAnswers(onboarding.data);

  const state = onboarding.data?.state;
  const order = onboarding.data ? askedSteps(onboarding.data) : [];
  // NOT_STARTED begins at the first step; COMPLETE shows the summary.
  const active = position?.step ?? (state === 'NOT_STARTED' ? order[0]! : (state ?? ''));
  const onProgress = useCallback<TReport>((step, index, keys, go) => {
    setOpen({ index, keys, go });
    setLists((all) => ({ ...all, [step]: keys }));
    setSeen((all) => {
      const before = all[step] ?? [];
      const now = keys.slice(0, index + 1).filter((k) => !before.includes(k));
      return now.length === 0 ? all : { ...all, [step]: [...before, ...now] };
    });
  }, []);

  if (onboarding.isPending) {
    return (
      <SCenter aria-busy="true">
        <Spinner />
      </SCenter>
    );
  }
  if (onboarding.isError || !onboarding.data) {
    return (
      <SCenter>
        <Alert tone="danger">{t('common.errorGeneric')}</Alert>
      </SCenter>
    );
  }

  const data = onboarding.data;
  const activeIndex = order.indexOf(active);
  const completed = new Set<string>(data.steps.filter((s) => s.completed).map((s) => s.step));

  const goTo = (step: string, entry = 'start') => {
    setOpen(null);
    setPosition({ step, entry });
  };
  /** From the stepper: moving ahead leaves unsaved changes of the open step behind. */
  const jumpTo = (step: string, entry = 'start') => {
    if (order.indexOf(step) > activeIndex) drafts.clear(`${active}.`);
    goTo(step, entry);
  };

  // After a save, walk forward one step (never past the first unfinished one).
  const onDone = (next: TOnboarding) => {
    queryClient.setQueryData(ONBOARDING_KEY, next);
    void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ['me', 'plan-options'] });
    void queryClient.invalidateQueries({ queryKey: ['me', 'menu'] });
    // The saved answer can remove a later step (a single delivery mode is not asked).
    const nextOrder = askedSteps(next);
    const firstOpen =
      next.state === COMPLETE ? nextOrder.length : Math.max(0, nextOrder.indexOf(next.state));
    const target = Math.min(activeIndex + 1, firstOpen);
    if (target >= nextOrder.length) setPosition(null);
    else goTo(nextOrder[target]!);
  };

  const keysOf = (step: string) => lists[step] ?? ONBOARDING_SCREENS[step]!.base;
  // Delivery screens are named by a period id, known only after the step opens.
  const itemKey = (step: string, key: string, i: number) =>
    `${step}.${step === 'DELIVERY_WINDOW' ? i : key}`;
  const screensOf = (step: string): TTreeSection['screens'] => {
    if (step === active && open) {
      return open.keys.map((key, i) => ({
        key: itemKey(step, key, i),
        label: onboardingScreenLabel(step, key, i, open.keys.length),
        state:
          i === open.index
            ? 'current'
            : i < open.index || seen[step]?.includes(key)
              ? 'done'
              : 'upcoming',
        // Later screens open with "Nastavi", so every answer is checked on the way.
        onOpen: i < open.index ? () => open.go(i) : undefined,
      }));
    }
    const isDone = completed.has(step);
    return keysOf(step).map((key, i, all) => ({
      key: itemKey(step, key, i),
      label: onboardingScreenLabel(step, key, i, all.length),
      state: isDone ? 'done' : 'upcoming',
      onOpen: isDone ? () => jumpTo(step, key) : undefined,
    }));
  };

  const sections: TTreeSection[] = SECTIONS.map((section) => {
    const steps = section.steps.filter((s) => order.includes(s));
    const isCurrent = steps.includes(active);
    const fill = sectionProgress(
      steps,
      completed,
      Object.fromEntries(
        steps.map((s) => [
          s,
          {
            count: seen[s]?.length ?? 0,
            of: keysOf(s).length,
          },
        ]),
      ),
    );
    return {
      key: section.key,
      label: section.label,
      state: isCurrent ? 'current' : fill === 1 ? 'done' : 'upcoming',
      answer: fill === 1 ? answers[section.key] : null,
      fill,
      screens: isCurrent ? steps.flatMap(screensOf) : [],
      onOpen: !isCurrent && completed.has(steps[0]!) ? () => jumpTo(steps[0]!) : undefined,
    };
  });
  const sectionIndex = sections.findIndex((s) => s.state === 'current');
  const current = sections[sectionIndex];
  const screen = current?.screens.find((s) => s.state === 'current');
  const total = Math.round((sections.reduce((sum, s) => sum + s.fill, 0) / sections.length) * 100);
  const progress = {
    role: 'progressbar',
    'aria-label': 'Napredak',
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': total,
  } as const;

  const Step = STEP_COMPONENTS[active];
  const stepProps: TStepProps = {
    onboarding: data,
    step: active,
    onDone,
    entry: position?.entry ?? 'start',
    onExit: activeIndex > 0 ? () => goTo(order[activeIndex - 1]!, 'end') : undefined,
    onProgress,
  };
  const planFor = household.active && !household.active.isOwner && (
    <SFor>Plan za: {household.active.displayName ?? 'člana domaćinstva'}</SFor>
  );
  const exit = () => setExitOpen(true);

  return (
    <DraftsContext.Provider value={drafts}>
      <SPage>
        <SPanel>
          <BrandLogo companyName={companyName} size="md" />
          {planFor}
          <SPanelNav aria-label="Koraci podešavanja">
            <StepsTree sections={sections} />
          </SPanelNav>
          <SPanelFoot>
            <STotal {...progress} $percent={total}>
              <span>{total}% gotovo</span>
              <i />
            </STotal>
            <button type="button" onClick={exit}>
              <Icon name="close" size={18} />
              Prekini podešavanje
            </button>
          </SPanelFoot>
        </SPanel>

        <SMobileBar>
          <div>
            <SMobileStep
              type="button"
              aria-haspopup="dialog"
              onClick={() => setStepsOpen(true)}
              disabled={!current}
            >
              {current ? (
                <>
                  <span>
                    Korak {sectionIndex + 1} od {sections.length} · {current.label}
                  </span>
                  <strong>
                    {screen?.label ?? current.label}
                    <Icon name="chevronRight" size={16} />
                  </strong>
                </>
              ) : (
                <strong>Gotovo</strong>
              )}
            </SMobileStep>
            {planFor}
            <SExit type="button" aria-label="Prekini podešavanje" onClick={exit}>
              <Icon name="close" size={22} />
            </SExit>
          </div>
          <SProgress {...progress}>
            {sections.map((section) => (
              <SSegment key={section.key} $fill={section.fill} />
            ))}
          </SProgress>
        </SMobileBar>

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
          open={stepsOpen}
          onClose={() => setStepsOpen(false)}
          title="Koraci podešavanja"
          description="Dodirnite završen korak da ga promenite."
        >
          <STreeCard>
            <StepsTree sections={sections} onNavigate={() => setStepsOpen(false)} />
          </STreeCard>
        </Modal>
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
    </DraftsContext.Provider>
  );
};
