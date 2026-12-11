import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/custom/login-form';
import { getPublicFeatures } from '@/lib/features';

export const metadata: Metadata = { title: 'Prijava' };

const Page = async () => {
  const { registrationEnabled } = await getPublicFeatures();
  return (
    <Suspense>
      <LoginForm registrationEnabled={registrationEnabled} />
    </Suspense>
  );
};

export default Page;
