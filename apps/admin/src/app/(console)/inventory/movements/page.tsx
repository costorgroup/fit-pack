import type { Metadata } from 'next';
import { StockMovements } from '@/components/custom/inventory-overview/movements';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Kretanja zaliha' };

const Page = () => (
  <>
    <PageHeader
      title="Kretanja zaliha"
      description="Knjiga se ne menja; ispravka je novo kretanje sa razlogom."
    />
    <StockMovements />
  </>
);

export default Page;
