import type { Metadata } from 'next';
import { InventoryOverview } from '@/components/custom/inventory-overview';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Zalihe' };

const Page = () => (
  <>
    <PageHeader
      title="Zalihe"
      description="Stanje po stavci i lotu. Slobodno je ono što nije obećano proizvodnji."
    />
    <InventoryOverview />
  </>
);

export default Page;
