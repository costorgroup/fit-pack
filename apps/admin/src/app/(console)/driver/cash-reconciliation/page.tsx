import type { Metadata } from 'next';
import { DriverCash } from '@/components/custom/driver-cash';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Predaja gotovine' };

const Page = () => (
  <>
    <PageHeader
      title="Predaja gotovine"
      description="Naplaćeno pouzeće i predaja na kraju smene."
    />
    <DriverCash />
  </>
);

export default Page;
