import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RenewalPanel } from '@/components/custom/renewal-panel';

export const metadata: Metadata = { title: 'Obnova paketa' };

const Page = () => (
  <Suspense>
    <RenewalPanel />
  </Suspense>
);

export default Page;
