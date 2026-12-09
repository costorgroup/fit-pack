import type { Metadata } from 'next';
import { SubscriptionDetail } from '@/components/custom/subscription-detail';

export const metadata: Metadata = { title: 'Pretplata' };

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <SubscriptionDetail id={id} />;
};

export default Page;
