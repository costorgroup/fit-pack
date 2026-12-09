import type { Metadata } from 'next';
import { AnalyticsDashboard } from '@/components/custom/analytics-dashboard';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Analitika' };

const Page = () => (
  <>
    <PageHeader
      title="Analitika"
      description="Prodaja, novac, proizvodnja, zalihe i dostava u periodu, u poređenju sa prethodnim."
    />
    <AnalyticsDashboard />
  </>
);

export default Page;
