import type { Metadata } from 'next';
import { InventoryOverview } from '@/components/custom/inventory-overview';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Zalihe' };

const Page = () => (
  <>
    <PageHeader
      title="Zalihe"
      description="Lotovi, rokovi, rezervacije, otpis i kretanja zaliha."
    />
    <InventoryOverview />
  </>
);

export default Page;
