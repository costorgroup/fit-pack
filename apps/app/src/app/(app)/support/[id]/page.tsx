import type { Metadata } from 'next';
import { SupportConversation } from '@/components/custom/support-center';

export const metadata: Metadata = { title: 'Prepiska · Podrška' };

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <SupportConversation id={id} />;
};

export default Page;
