import type { ReactNode } from 'react';
import { AppShell } from '@/components/custom/app-shell';
import { AuthGate } from '@/components/custom/auth-gate';
import { getBrand } from '@/lib/brand';

const AppLayout = async ({ children }: { children: ReactNode }) => {
  const { companyName } = await getBrand();
  return (
    <AppShell companyName={companyName}>
      <AuthGate>{children}</AuthGate>
    </AppShell>
  );
};

export default AppLayout;
