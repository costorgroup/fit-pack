import type { Metadata } from 'next';
import { ProcurementBoard } from '@/components/custom/procurement-board';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Trebovanje i narudžbenice' };

const Page = () => (
  <>
    <PageHeader
      title="Trebovanje i narudžbenice"
      description="Šta nedostaje, zaokruženo na pakovanja dobavljača; narudžbenice i prijem robe."
    />
    <ProcurementBoard />
  </>
);

export default Page;
