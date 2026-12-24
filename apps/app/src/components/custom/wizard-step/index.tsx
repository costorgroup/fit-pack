'use client';

import { t } from '@fitpack/i18n';
import { Alert, Button, FoodIllustration, Icon } from '@fitpack/ui-web';
import { useEffect } from 'react';
import { MoreBelow } from './more-below';
import {
  SBody,
  SBubble,
  SEyebrow,
  SFooter,
  SFooterInner,
  SForm,
  SHeader,
  SHint,
  SScreen,
  SSpacer,
  STitle,
} from './styles';
import type { TWizardStepProps } from './types';

/** One onboarding screen: friendly header, content, and a pinned back/continue bar. */
export const WizardStep = ({
  screenKey,
  eyebrow,
  title,
  hint,
  illustration,
  error,
  children,
  submitLabel = t('common.continue'),
  submitting = false,
  submitDisabled = false,
  onSubmit,
  onBack,
  secondary,
  moreHint = true,
  wide = false,
}: TWizardStepProps) => {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screenKey]);

  return (
    <SForm method="post" noValidate onSubmit={onSubmit}>
      <SScreen key={screenKey} $wide={wide}>
        <SHeader>
          {illustration && (
            <SBubble aria-hidden="true">
              <FoodIllustration name={illustration} size={56} />
            </SBubble>
          )}
          {eyebrow && <SEyebrow>{eyebrow}</SEyebrow>}
          <STitle>{title}</STitle>
          {hint && <SHint>{hint}</SHint>}
        </SHeader>
        {error && <Alert tone="danger">{error}</Alert>}
        {children && <SBody>{children}</SBody>}
        {moreHint && <MoreBelow />}
      </SScreen>
      <SFooter>
        <SFooterInner>
          {onBack && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={onBack}
              startIcon={<Icon name="chevronLeft" />}
            >
              Nazad
            </Button>
          )}
          <SSpacer />
          {secondary}
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            disabled={submitDisabled}
            endIcon={<Icon name="chevronRight" />}
          >
            {submitLabel}
          </Button>
        </SFooterInner>
      </SFooter>
    </SForm>
  );
};
