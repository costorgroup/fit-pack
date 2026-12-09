import type { Metadata } from 'next';
import { Suspense } from 'react';
import { StaffLoginForm } from '@/components/custom/staff-login-form';

export const metadata: Metadata = { title: 'Prijava' };

const Page = () => (
  <Suspense>
    <StaffLoginForm />
  </Suspense>
);

export default Page;
