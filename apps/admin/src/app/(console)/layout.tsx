import type { ReactNode } from 'react';
import { AdminShell } from '@/components/custom/admin-shell';
import { StaffGate } from '@/components/custom/staff-gate';
import { getBrand } from '@/lib/brand';

/** The gate wraps the whole shell: nothing of the console shows before the session is known. */
const ConsoleLayout = async ({ children }: { children: ReactNode }) => {
  const { companyName } = await getBrand();
  return (
    <StaffGate companyName={companyName}>
      <AdminShell companyName={companyName}>{children}</AdminShell>
    </StaffGate>
  );
};

export default ConsoleLayout;
