import type { Metadata } from 'next';
import { SupportThread } from '@/components/custom/support-inbox/thread';

export const metadata: Metadata = { title: 'Prepiska · Podrška' };

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <SupportThread id={id} />;
};

export default Page;
