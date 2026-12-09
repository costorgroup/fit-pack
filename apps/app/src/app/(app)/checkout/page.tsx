import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckoutForm } from '@/components/custom/checkout-form';

export const metadata: Metadata = { title: 'Plaćanje' };

const Page = () => (
  <Suspense>
    <CheckoutForm />
  </Suspense>
);

export default Page;
