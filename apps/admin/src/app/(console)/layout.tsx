import type { ReactNode } from 'react';
import { AdminShell } from '@/components/custom/admin-shell';
import { StaffGate } from '@/components/custom/staff-gate';
import { getBrand } from '@/lib/brand';

const ConsoleLayout = async ({ children }: { children: ReactNode }) => {
  const { companyName } = await getBrand();
  return (
    <AdminShell companyName={companyName}>
      <StaffGate>{children}</StaffGate>
    </AdminShell>
  );
};

export default ConsoleLayout;
