import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SetPasswordForm } from '@/components/custom/set-password-form';

export const metadata: Metadata = { title: 'Nova lozinka' };

const Page = () => (
  <Suspense>
    <SetPasswordForm mode="reset-password" />
  </Suspense>
);

export default Page;
