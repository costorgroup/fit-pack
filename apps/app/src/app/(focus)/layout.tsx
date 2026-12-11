import type { ReactNode } from 'react';
import { AuthGate } from '@/components/custom/auth-gate';
import { getBrand } from '@/lib/brand';

/** Signed-in screens without the dashboard navigation (onboarding: no distractions). */
const FocusLayout = async ({ children }: { children: ReactNode }) => {
  const { companyName } = await getBrand();
  return <AuthGate companyName={companyName}>{children}</AuthGate>;
};

export default FocusLayout;
