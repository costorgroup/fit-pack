import type { Metadata } from 'next';
import { Suspense } from 'react';
import { VerifyEmailPanel } from '@/components/custom/verify-email-panel';

export const metadata: Metadata = { title: 'Potvrda e-pošte' };

const Page = () => (
  <Suspense>
    <VerifyEmailPanel />
  </Suspense>
);

export default Page;
