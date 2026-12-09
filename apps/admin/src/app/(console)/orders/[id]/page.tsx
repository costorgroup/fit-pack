import type { Metadata } from 'next';
import { OrderDetail } from '@/components/custom/order-detail';

export const metadata: Metadata = { title: 'Porudžbina' };

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <OrderDetail id={id} />;
};

export default Page;
