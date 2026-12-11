'use client';

import { BrandLogo } from '../brand-logo';
import { Spinner } from '../../ui/spinner';
import { SContent, SSplash } from './styles';
import type { TSessionSplashProps } from './types';

/**
 * Shown by the auth gates while the session is being checked (or the browser is on its way to the
 * sign-in page), instead of the app frame: signed-out visitors never see the dashboard flash.
 */
export const SessionSplash = ({
  companyName,
  suffix,
  label = 'Učitavanje…',
  children,
}: TSessionSplashProps) => (
  <SSplash aria-busy={children ? undefined : true}>
    <SContent>
      <BrandLogo companyName={companyName} suffix={suffix} size="lg" />
      {children ?? <Spinner label={label} size={28} />}
    </SContent>
  </SSplash>
);
