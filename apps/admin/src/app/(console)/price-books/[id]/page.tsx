import type { Metadata } from 'next';
import { PriceBookEditor } from '@/components/custom/price-book-editor';

export const metadata: Metadata = { title: 'Cenovnik' };

const Page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return <PriceBookEditor id={id} />;
};

export default Page;
