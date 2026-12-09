import type { Metadata } from 'next';
import { Suspense } from 'react';
import { HouseholdClaimForm } from '@/components/custom/household-claim-form';

export const metadata: Metadata = { title: 'Preuzmite svoj profil' };

const Page = () => (
  <Suspense>
    <HouseholdClaimForm />
  </Suspense>
);

export default Page;
