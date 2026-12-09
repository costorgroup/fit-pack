import type { Metadata } from 'next';
import { SupplierList } from '@/components/custom/supplier-list';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Dobavljači' };

const Page = () => (
  <>
    <PageHeader
      title="Dobavljači"
      description="Dobavljači, ponude (pakovanja) i istorija cena. Cene su bez PDV-a."
    />
    <SupplierList />
  </>
);

export default Page;
