import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DevPayment } from '@/components/custom/dev-payment';

export const metadata: Metadata = { title: 'Razvojno plaćanje' };

const Page = () => (
  <Suspense>
    <DevPayment />
  </Suspense>
);

export default Page;
