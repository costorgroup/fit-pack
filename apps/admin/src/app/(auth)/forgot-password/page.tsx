import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ForgotPasswordForm } from '@/components/custom/forgot-password-form';

export const metadata: Metadata = { title: 'Zaboravljena lozinka' };

const Page = () => (
  <Suspense>
    <ForgotPasswordForm />
  </Suspense>
);

export default Page;
