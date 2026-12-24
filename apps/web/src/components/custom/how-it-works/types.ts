import type { TPublicPage } from '@fitpack/api-client';
import type { TCmsSection } from '@/lib/cms-sections';

export type THowItWorksProps = {
  page: TPublicPage;
  /** Sign-up link for the call to action; `null` while sign-up is closed (no button). */
  registerUrl: string | null;
};

export type TStepRowProps = { step: TCmsSection; index: number };
