import type { Metadata } from 'next';
import { SupplierEditor } from '@/components/custom/supplier-editor';

export const metadata: Metadata = { title: 'Dobavljač' };

const Page = async ({ params }: PageProps<'/suppliers/[id]'>) => {
  const { id } = await params;
  return <SupplierEditor supplierId={id} />;
};

export default Page;
