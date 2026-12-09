import type { Metadata } from 'next';
import { ReadinessBoard } from '@/components/custom/readiness-board';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Spremnost za pokretanje' };

const Page = () => (
  <>
    <PageHeader
      title="Spremnost za pokretanje"
      description="Šta mora biti rešeno pre stvarnih uplata i isporuke hrane."
    />
    <ReadinessBoard />
  </>
);

export default Page;
