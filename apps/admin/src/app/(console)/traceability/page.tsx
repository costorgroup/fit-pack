import type { Metadata } from 'next';
import { TraceabilitySearch } from '@/components/custom/traceability-search';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Sledljivost' };

const Page = () => (
  <>
    <PageHeader
      title="Sledljivost"
      description="Od lota dobavljača do kupca i od obroka do lota."
    />
    <TraceabilitySearch />
  </>
);

export default Page;
