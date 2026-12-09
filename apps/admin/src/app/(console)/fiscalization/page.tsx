import type { Metadata } from 'next';
import { FiscalQueue } from '@/components/custom/fiscal-queue';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Fiskalizacija' };

const Page = () => (
  <>
    <PageHeader
      title="Fiskalizacija"
      description="Fiskalni računi za plaćanja, pouzeće, završene pakete i povraćaje."
    />
    <FiscalQueue />
  </>
);

export default Page;
