import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SetPasswordForm } from '@/components/custom/set-password-form';

export const metadata: Metadata = { title: 'Poziv' };

const Page = () => (
  <Suspense>
    <SetPasswordForm mode="accept-invite" />
  </Suspense>
);

export default Page;
