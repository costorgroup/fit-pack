import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NotMeConfirm } from '@/components/custom/not-me-confirm';

export const metadata: Metadata = { title: 'Nisam bio ja', robots: { index: false } };

const Page = () => (
  <Suspense>
    <NotMeConfirm />
  </Suspense>
);

export default Page;
