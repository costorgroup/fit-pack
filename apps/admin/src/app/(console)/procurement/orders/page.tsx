import type { Metadata } from 'next';
import { PurchaseOrders } from '@/components/custom/procurement-board/orders';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Narudžbenice' };

const Page = () => (
  <>
    <PageHeader title="Narudžbenice" description="Narudžbenice dobavljačima i prijem robe." />
    <PurchaseOrders />
  </>
);

export default Page;
