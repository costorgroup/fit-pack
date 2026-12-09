import type { Metadata } from 'next';
import { KitchenLoadBoard } from '@/components/custom/kitchen-load-board';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Opterećenje kuhinja' };

const Page = () => (
  <>
    <PageHeader
      title="Opterećenje kuhinja"
      description="Koliko je obroka zakazano po kuhinji i danu u odnosu na kapacitet."
    />
    <KitchenLoadBoard />
  </>
);

export default Page;
