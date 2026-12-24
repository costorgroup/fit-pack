import type { Metadata } from 'next';
import { DurationList } from '@/components/custom/package-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Trajanja' };

const Page = () => (
  <>
    <PageHeader
      title="Trajanja"
      description="Test dan ima fiksan broj dana. Paketi u nedeljama imaju 5 ili 7 dana sa obrocima, po izboru kupca."
    />
    <DurationList />
  </>
);

export default Page;
