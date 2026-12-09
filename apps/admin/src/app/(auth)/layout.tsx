import type { ReactNode } from 'react';
import { AuthCard } from '@/components/custom/auth-card';
import { getBrand } from '@/lib/brand';

const AuthLayout = async ({ children }: { children: ReactNode }) => {
  const { companyName } = await getBrand();
  return (
    <AuthCard companyName={companyName} suffix="Admin">
      {children}
    </AuthCard>
  );
};

export default AuthLayout;
