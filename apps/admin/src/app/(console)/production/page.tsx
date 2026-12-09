import type { Metadata } from 'next';
import { ProductionPlanner } from '@/components/custom/production-planner';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Proizvodnja' };

const Page = () => (
  <>
    <PageHeader
      title="Proizvodnja"
      description="Zaključavanje dana otpreme, serije, izdavanje lotova i kontrola kvaliteta."
    />
    <ProductionPlanner />
  </>
);

export default Page;
