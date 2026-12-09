import type { Metadata } from 'next';
import { FleetAndCash } from '@/components/custom/fleet-and-cash';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Vozači i gotovina' };

const Page = () => (
  <>
    <PageHeader
      title="Vozači i gotovina"
      description="Vozači, rashlađena vozila i obračun pouzeća."
    />
    <FleetAndCash />
  </>
);

export default Page;
