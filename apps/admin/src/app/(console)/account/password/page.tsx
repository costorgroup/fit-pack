import type { Metadata } from 'next';
import { PasswordSettings } from '@/components/custom/account-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Lozinka · Moj nalog' };

const Page = () => (
  <>
    <PageHeader title="Lozinka" description="Promena lozinke za prijavu." />
    <PasswordSettings />
  </>
);

export default Page;
