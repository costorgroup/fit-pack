import type { Metadata } from 'next';
import { VehicleList } from '@/components/custom/fleet-and-cash';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Vozila' };

const Page = () => (
  <>
    <PageHeader
      title="Vozila"
      description="Obroci se voze samo rashlađenim vozilom; temperatura se upisuje pri polasku."
    />
    <VehicleList />
  </>
);

export default Page;
