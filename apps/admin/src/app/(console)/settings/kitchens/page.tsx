import type { Metadata } from 'next';
import { KitchenSettings } from '@/components/custom/kitchen-panel';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Kuhinje' };

const Page = () => (
  <>
    <PageHeader
      title="Kuhinje"
      description="Kapacitet, oblasti koje kuhinja služi i odobrenje bezbednosti hrane."
    />
    <KitchenSettings />
  </>
);

export default Page;
