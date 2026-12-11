import type { ReactNode } from 'react';
import { AppShell } from '@/components/custom/app-shell';
import { AuthGate } from '@/components/custom/auth-gate';
import { getBrand } from '@/lib/brand';

/** The gate wraps the whole shell: nothing of the app shows before the session is known. */
const AppLayout = async ({ children }: { children: ReactNode }) => {
  const { companyName } = await getBrand();
  return (
    <AuthGate companyName={companyName}>
      <AppShell companyName={companyName}>{children}</AppShell>
    </AuthGate>
  );
};

export default AppLayout;
