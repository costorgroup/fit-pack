import type { Metadata } from 'next';
import { DriverList } from '@/components/custom/fleet-and-cash';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Vozači' };

const Page = () => (
  <>
    <PageHeader
      title="Vozači"
      description="Nalog sa ulogom „Vozač“ dodaje se u „Zaposleni“, a ovde se aktivira. Prosečna vremena su iz poslednjih 30 dana."
    />
    <DriverList />
  </>
);

export default Page;
