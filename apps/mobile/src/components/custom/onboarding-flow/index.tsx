import { useTheme } from '@emotion/react';
import { type TOnboarding } from '@fitpack/api-client';
import {
  askedSteps,
  ONBOARDING_SCREENS,
  ONBOARDING_SECTIONS,
  onboardingScreenLabel,
  sectionProgress,
} from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { Alert, BrandLogo, Glyph } from '@fitpack/ui-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmDialog } from '../confirm-dialog';
import { useAuth } from '@/lib/auth';
import { personName, useHousehold } from '@/lib/household';
import { ONBOARDING_KEY, useOnboarding } from '@/lib/plan';
import { usePublicBrand } from '@/lib/use-public-brand';
import { CompletedScreen } from './completed';
import { AddressStep } from './steps/address';
import { AllergenStep, PreferencesStep } from './steps/diet';
import { DeliveryModeStep, DurationStep, MealStep, ReviewStep, WindowStep } from './steps/plan';
import { ProfileStep } from './steps/profile';
import {
  SCenter,
  SExit,
  SFill,
  SFor,
  SHeading,
  SLogo,
  SPage,
  SProgress,
  SRow,
  SSection,
  SStepText,
  STop,
  STrack,
} from './styles';
import type { TStepProps } from './types';
import { createDrafts, DraftsContext } from './use-screens';

const COMPLETE = 'COMPLETE';
const STEPS: Record<string, (props: TStepProps) => ReactNode> = {
  PROFILE: ProfileStep,
  ADDRESS: AddressStep,
  PREFERENCES: PreferencesStep,
  ALLERGEN_SAFETY: AllergenStep,
  MEAL_PREFERENCES: MealStep,
  DELIVERY_MODE: DeliveryModeStep,
  DELIVERY_WINDOW: WindowStep,
  PACKAGE_SELECTION: DurationStep,
  REVIEW: ReviewStep,
};

type TPosition = { step: string; entry: 'start' | 'end' };

/**
 * Same flow as the web app (ADR 016): one question per screen, a segmented progress bar per
 * section, X asks before leaving, back/continue pinned to the bottom. Every step is saved on
 * the server, so the customer resumes after the last finished one on any device.
 */
export const OnboardingFlow = () => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const auth = useAuth();
  const brand = usePublicBrand();
  const household = useHousehold();
  const onboarding = useOnboarding();
  const [position, setPosition] = useState<TPosition | null>(null);
  const [drafts] = useState(createDrafts);
  const [open, setOpen] = useState<{ index: number; keys: string[] } | null>(null);
  // Screens seen in this visit, per step.
  const [seen, setSeen] = useState<Record<string, string[]>>({});
  const [exitOpen, setExitOpen] = useState(false);
  const onProgress = useCallback<TStepProps['onProgress']>((step, index, keys) => {
    setOpen({ index, keys });
    setSeen((all) => {
      const before = all[step] ?? [];
      const now = keys.slice(0, index + 1).filter((k) => !before.includes(k));
      return now.length === 0 ? all : { ...all, [step]: [...before, ...now] };
    });
  }, []);

  if (onboarding.isPending)
    return (
      <SCenter>
        <ActivityIndicator color={theme.colors.accent.solid} />
      </SCenter>
    );
  if (onboarding.isError || !onboarding.data)
    return (
      <SCenter>
        <Alert tone="danger" message={t('common.errorGeneric')} />
      </SCenter>
    );

  const data = onboarding.data;
  const order = askedSteps(data);
  const serverStep = data.state === 'NOT_STARTED' ? order[0]! : data.state;
  const active = position?.step ?? serverStep;
  const activeIndex = order.indexOf(active);
  const completed = new Set<string>(data.steps.filter((s) => s.completed).map((s) => s.step));

  const goTo = (step: string, entry: TPosition['entry'] = 'start') => {
    setOpen(null);
    setPosition({ step, entry });
  };

  const onDone = (next: TOnboarding) => {
    queryClient.setQueryData(ONBOARDING_KEY, next);
    void queryClient.invalidateQueries({ queryKey: ['me', 'plan-options'] });
    void queryClient.invalidateQueries({ queryKey: ['me', 'menu'] });
    void auth.reload();
    // The saved answer can remove a later step (a single delivery mode is not asked).
    const nextOrder = askedSteps(next);
    const firstOpen =
      next.state === COMPLETE ? nextOrder.length : Math.max(0, nextOrder.indexOf(next.state));
    const target = Math.min(activeIndex + 1, firstOpen);
    if (target >= nextOrder.length) setPosition({ step: COMPLETE, entry: 'start' });
    else goTo(nextOrder[target]!);
  };

  const sectionIndex = ONBOARDING_SECTIONS.findIndex((s) => s.steps.includes(active));
  // Finished sections stay full when the customer goes back (same rule as the web app).
  const fill = (i: number) => {
    const steps = ONBOARDING_SECTIONS[i]!.steps.filter((s) => order.includes(s));
    const parts = steps.map((s) => [
      s,
      {
        count: seen[s]?.length ?? 0,
        of: s === active && open ? open.keys.length : ONBOARDING_SCREENS[s]!.base.length,
      },
    ]);
    return sectionProgress(steps, completed, Object.fromEntries(parts));
  };
  const screen = open
    ? onboardingScreenLabel(active, open.keys[open.index]!, open.index, open.keys.length)
    : null;
  const current = ONBOARDING_SECTIONS[sectionIndex];
  const forMember = household.active && !household.active.isOwner ? household.active : null;
  const Step = STEPS[active];

  return (
    <DraftsContext.Provider value={drafts}>
      <SPage>
        <STop style={{ paddingTop: insets.top + theme.spacingNumber[2] }}>
          <SRow>
            <SLogo accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <BrandLogo companyName={brand.data?.companyName ?? 'FitPack'} height={36} markOnly />
            </SLogo>
            <SHeading accessibilityRole="header">
              <SStepText>
                {current
                  ? `Korak ${sectionIndex + 1} od ${ONBOARDING_SECTIONS.length} · ${current.label}`
                  : 'Gotovo'}
              </SStepText>
              <SSection>{current ? (screen ?? current.label) : 'Plan je spreman'}</SSection>
            </SHeading>
            <SExit
              accessibilityRole="button"
              accessibilityLabel="Prekini podešavanje"
              onPress={() => setExitOpen(true)}
            >
              <Glyph name="close" size={22} color={theme.colors.text.primary} />
            </SExit>
          </SRow>
          <SProgress
            accessibilityRole="progressbar"
            accessibilityLabel="Napredak"
            accessibilityValue={{
              min: 0,
              max: ONBOARDING_SECTIONS.length,
              now: ONBOARDING_SECTIONS.filter((_, i) => fill(i) === 1).length,
            }}
          >
            {ONBOARDING_SECTIONS.map((s, i) => (
              <STrack key={s.key}>
                <SFill style={{ width: `${Math.round(fill(i) * 100)}%` }} />
              </STrack>
            ))}
          </SProgress>
          {forMember ? <SFor>Plan za: {personName(forMember)}</SFor> : null}
        </STop>

        {Step ? (
          <Step
            key={`${active}:${position?.entry ?? 'start'}`}
            step={active}
            onboarding={data}
            onDone={onDone}
            entry={position?.entry ?? 'start'}
            onExit={activeIndex > 0 ? () => goTo(order[activeIndex - 1]!, 'end') : undefined}
            onProgress={onProgress}
          />
        ) : (
          <CompletedScreen
            quoteId={data.plan.quoteId}
            onBack={() => goTo(order[order.length - 1]!, 'end')}
          />
        )}

        <ConfirmDialog
          open={exitOpen}
          title="Prekinuti podešavanje?"
          description="Završeni koraci su sačuvani. Kad se vratite, nastavljate tamo gde ste stali; odgovori sa trenutnog ekrana se ne čuvaju."
          confirmLabel="Izađi"
          cancelLabel="Nastavi podešavanje"
          danger
          onClose={() => setExitOpen(false)}
          onConfirm={() => {
            setExitOpen(false);
            router.replace(forMember ? '/household' : '/');
          }}
        />
      </SPage>
    </DraftsContext.Provider>
  );
};
