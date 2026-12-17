'use client';

import { AuthLayout, useCookieConsent } from '@fitpack/ui-web';
import { usePathname } from 'next/navigation';
import { ADMIN_AUTH_COPY, ADMIN_HIGHLIGHTS } from './data';
import { SDots, SFloat, SNumber, SProgress, SRow, SStack } from './styles';
import type { TAuthCardProps } from './types';

/** Illustration only (aria-hidden by the layout): a route, packing and kitchen card. */
const Showcase = () => (
  <SStack>
    <SFloat $top={0} $left={0} $delay={0}>
      <SRow>
        <strong>Ruta · 18:00–20:00</strong>
        <small>6/9</small>
      </SRow>
      <SDots>
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} data-done={i < 6} />
        ))}
      </SDots>
    </SFloat>
    <SFloat $top={112} $left={30} $delay={1.2}>
      <small>Pakovanje</small>
      <SRow>
        <SNumber>96%</SNumber>
        <small>provereno skenom</small>
      </SRow>
      <SProgress $value={96} />
    </SFloat>
    <SFloat $top={218} $left={6} $delay={2.4}>
      <SRow>
        <strong>Kuhinja</strong>
        <small>serije spremne</small>
      </SRow>
      <SProgress $value={72} />
    </SFloat>
  </SStack>
);

/** Split sign-in layout for staff; only the form changes between auth screens. */
export const AuthCard = ({ companyName, suffix, children }: TAuthCardProps) => {
  const consent = useCookieConsent();
  return (
    <AuthLayout
      onCookieSettings={consent.openPreferences}
      companyName={companyName}
      suffix={suffix}
      pathname={usePathname()}
      headline={ADMIN_AUTH_COPY.headline}
      description={ADMIN_AUTH_COPY.description}
      highlights={ADMIN_HIGHLIGHTS}
      showcase={<Showcase />}
      footnote="Pristup samo za zaposlene. Sve radnje se beleže."
    >
      {children}
    </AuthLayout>
  );
};
