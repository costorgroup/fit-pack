import type { Metadata } from 'next';
import { RoutePlanner } from '@/components/custom/route-planner';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Rute' };

const Page = () => (
  <>
    <PageHeader
      title="Rute"
      description="Rute po terminu, redosled stajališta, procene i dodela vozača i vozila."
    />
    <RoutePlanner />
  </>
);

export default Page;
