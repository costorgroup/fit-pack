import type { Metadata } from 'next';
import { HoldingTimes } from '@/components/custom/kitchen-safety';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Rokovi čuvanja' };

const Page = () => (
  <>
    <PageHeader
      title="Rokovi čuvanja"
      description="Obrok se nudi samo ako mu je potvrđen rok bar toliki koliki traži način dostave."
    />
    <HoldingTimes />
  </>
);

export default Page;
