import { t } from '@fitpack/i18n';
import { Alert, Button } from '@fitpack/ui-native';
import { useTheme } from '@emotion/react';
import { SLead, STitle } from '../form-layout';
import { Screen } from '../screen';
import { SBusy, SStep } from './styles';
import { ONBOARDING_SECTIONS } from '@fitpack/contracts';
import type { TWizardScreenProps } from './types';

/** One onboarding step on mobile: progress label, heading, error and a submit button. */
export const WizardScreen = ({
  step,
  title,
  lead,
  error,
  loading = false,
  submitLabel = t('common.continue'),
  submitting = false,
  submitDisabled = false,
  onSubmit,
  children,
  footer,
}: TWizardScreenProps) => {
  const theme = useTheme();
  return (
    <Screen>
      <SStep>
        Korak {step} od {ONBOARDING_SECTIONS.length}
      </SStep>
      <STitle accessibilityRole="header">{title}</STitle>
      {lead ? <SLead>{lead}</SLead> : null}
      {error ? <Alert tone="danger" message={error} /> : null}
      {loading ? <SBusy color={theme.colors.accent.solid} /> : children}
      <Button
        label={submitLabel}
        fullWidth
        size="lg"
        loading={submitting}
        disabled={submitDisabled || loading}
        onPress={onSubmit}
      />
      {footer}
    </Screen>
  );
};
