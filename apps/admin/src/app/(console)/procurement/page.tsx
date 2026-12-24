import type { Metadata } from 'next';
import { ProcurementBoard } from '@/components/custom/procurement-board';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Trebovanje' };

const Page = () => (
  <>
    <PageHeader
      title="Trebovanje"
      description="Šta nedostaje za izabrani period, zaokruženo na pakovanja dobavljača."
    />
    <ProcurementBoard />
  </>
);

export default Page;
