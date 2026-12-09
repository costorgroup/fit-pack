import type { Metadata } from 'next';
import { KitchenSchedule } from '@/components/custom/kitchen-schedule';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Rokovi i neradni dani' };

const Page = () => (
  <>
    <PageHeader
      title="Rokovi i neradni dani"
      description="Kada se zaključavaju izmene i kada kuhinja ne radi."
    />
    <KitchenSchedule />
  </>
);

export default Page;
