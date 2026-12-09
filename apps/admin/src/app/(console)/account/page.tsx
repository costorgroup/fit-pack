import type { Metadata } from 'next';
import { ProfileSettings } from '@/components/custom/account-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Profil · Moj nalog' };

const Page = () => (
  <>
    <PageHeader title="Profil" description="Vaši podaci u administraciji." />
    <ProfileSettings />
  </>
);

export default Page;
