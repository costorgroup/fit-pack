import type { Metadata } from 'next';
import { DeviceSettings } from '@/components/custom/account-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Prijavljeni uređaji · Moj nalog' };

const Page = () => (
  <>
    <PageHeader title="Prijavljeni uređaji" description="Gde ste trenutno prijavljeni." />
    <DeviceSettings />
  </>
);

export default Page;
