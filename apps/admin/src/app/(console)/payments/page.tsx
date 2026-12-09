import type { Metadata } from 'next';
import { FinanceOverview } from '@/components/custom/finance-overview';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Plaćanja i usaglašavanje' };

const Page = () => (
  <>
    <PageHeader
      title="Plaćanja i usaglašavanje"
      description="Primljen i vraćen novac i sve što se ne slaže između uplata, knjiženja, gotovine i računa."
    />
    <FinanceOverview />
  </>
);

export default Page;
