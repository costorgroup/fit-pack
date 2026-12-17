'use client';

import { AuthLayout, useCookieConsent } from '@fitpack/ui-web';
import { usePathname } from 'next/navigation';
import { CUSTOMER_AUTH_COPY, CUSTOMER_HIGHLIGHTS } from './data';
import { MealShowcase } from './showcase';
import type { TAuthCardProps } from './types';

/** Split sign-in layout; only the form changes between auth screens. */
export const AuthCard = ({ companyName, suffix, children }: TAuthCardProps) => {
  const consent = useCookieConsent();
  return (
    <AuthLayout
      onCookieSettings={consent.openPreferences}
      companyName={companyName}
      suffix={suffix}
      pathname={usePathname()}
      headline={CUSTOMER_AUTH_COPY.headline}
      description={CUSTOMER_AUTH_COPY.description}
      highlights={CUSTOMER_HIGHLIGHTS}
      showcase={<MealShowcase />}
    >
      {children}
    </AuthLayout>
  );
};
