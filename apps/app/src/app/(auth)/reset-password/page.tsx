import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/custom/reset-password-form';

export const metadata: Metadata = { title: 'Nova lozinka' };

const Page = () => (
  <Suspense>
    <ResetPasswordForm />
  </Suspense>
);

export default Page;
