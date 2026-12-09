import type { Metadata } from 'next';
import { OrderList } from '@/components/custom/order-list';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Porudžbine' };

const Page = () => (
  <>
    <PageHeader
      title="Porudžbine"
      description="Porudžbine sa stanjem plaćanja. Iznosi su zamrznuti iz ponude."
    />
    <OrderList />
  </>
);

export default Page;
