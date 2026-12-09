import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/custom/login-form';

export const metadata: Metadata = { title: 'Prijava' };

const Page = () => (
  <Suspense>
    <LoginForm />
  </Suspense>
);

export default Page;
