import type { Metadata } from 'next';
import { MenuBuilder } from '@/components/custom/menu-builder';

export const metadata: Metadata = { title: 'Meni' };

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <MenuBuilder id={id} />;
};

export default Page;
