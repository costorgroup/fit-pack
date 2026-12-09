import type { Metadata } from 'next';
import { Suspense } from 'react';
import { UnsubscribeConfirm } from '@/components/custom/unsubscribe-confirm';

export const metadata: Metadata = { title: 'Odjava sa e-pošte', robots: { index: false } };

const Page = () => (
  <Suspense>
    <UnsubscribeConfirm />
  </Suspense>
);

export default Page;
