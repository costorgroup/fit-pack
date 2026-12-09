import type { Metadata } from 'next';
import { CustomerTable } from '@/components/custom/customer-table';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Kupci' };

const Page = () => (
  <>
    <PageHeader title="Kupci" description="Registrovani kupci i stanje podešavanja naloga." />
    <CustomerTable />
  </>
);

export default Page;
