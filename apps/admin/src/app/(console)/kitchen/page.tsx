import type { Metadata } from 'next';
import { ProductionPlanner } from '@/components/custom/production-planner';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Kuhinja' };

const Page = () => (
  <>
    <PageHeader
      title="Kuhinja"
      description="Serije za smenu: izdavanje sastojaka, završetak, kontrole i odobrenje."
    />
    <ProductionPlanner mode="kitchen" />
  </>
);

export default Page;
