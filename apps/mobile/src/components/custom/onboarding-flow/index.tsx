import { useTheme } from '@emotion/react';
import { type TOnboarding } from '@fitpack/api-client';
import { ONBOARDING_SECTIONS } from '@fitpack/contracts';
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
  const [progress, setProgress] = useState({ index: 0, count: 1 });
  const [exitOpen, setExitOpen] = useState(false);
  const onProgress = useCallback(
    (index: number, count: number) =>
      setProgress((p) => (p.index === index && p.count === count ? p : { index, count })),
    [],
  );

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
  const order: string[] = data.steps.map((s) => s.step);
  const serverStep = data.state === 'NOT_STARTED' ? order[0]! : data.state;
  const active = position?.step ?? serverStep;
  const activeIndex = order.indexOf(active);
  const completed = new Set<string>(data.steps.filter((s) => s.completed).map((s) => s.step));

  const goTo = (step: string, entry: TPosition['entry'] = 'start') => {
    setProgress({ index: 0, count: 1 });
    setPosition({ step, entry });
  };

  const onDone = (next: TOnboarding) => {
    queryClient.setQueryData(ONBOARDING_KEY, next);
    void queryClient.invalidateQueries({ queryKey: ['me', 'plan-options'] });
    void queryClient.invalidateQueries({ queryKey: ['me', 'menu'] });
    void auth.reload();
    const firstOpen =
      next.state === COMPLETE ? order.length : Math.max(0, order.indexOf(next.state));
    const target = Math.min(activeIndex + 1, firstOpen);
    if (target >= order.length) setPosition({ step: COMPLETE, entry: 'start' });
    else goTo(order[target]!);
  };

  const sectionIndex = ONBOARDING_SECTIONS.findIndex((s) => s.steps.includes(active));
  const fill = (i: number) => {
    if (active === COMPLETE) return 1;
    const section = ONBOARDING_SECTIONS[i]!;
    if (i !== sectionIndex) return section.steps.every((s) => completed.has(s)) ? 1 : 0;
    const within = section.steps.indexOf(active);
    return Math.max(
      0.06,
      (within + (progress.index + 0.5) / progress.count) / section.steps.length,
    );
  };
  const current = ONBOARDING_SECTIONS[sectionIndex];
  const forMember = household.active && !household.active.isOwner ? household.active : null;
  const Step = STEPS[active];

  return (
    <SPage>
      <STop style={{ paddingTop: insets.top + theme.spacingNumber[2] }}>
        <SRow>
          <SLogo accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <BrandLogo companyName={brand.data?.companyName ?? 'FitPack'} height={36} markOnly />
          </SLogo>
          <SHeading accessibilityRole="header">
            <SStepText>
              {current ? `Korak ${sectionIndex + 1} od ${ONBOARDING_SECTIONS.length}` : 'Gotovo'}
            </SStepText>
            <SSection>{current?.label ?? 'Plan je spreman'}</SSection>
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
  );
};
