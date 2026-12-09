import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PaymentStatus } from '@/components/custom/payment-status';

export const metadata: Metadata = { title: 'Status plaćanja' };

const Page = () => (
  <Suspense>
    <PaymentStatus />
  </Suspense>
);

export default Page;
