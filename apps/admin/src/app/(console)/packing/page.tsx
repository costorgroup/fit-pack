import type { Metadata } from 'next';
import { PackingStation } from '@/components/custom/packing-station';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Pakovanje' };

const Page = () => (
  <>
    <PageHeader
      title="Pakovanje"
      description="Kutije po dostavi, skeniranje obroka i štampa etiketa."
    />
    <PackingStation />
  </>
);

export default Page;
