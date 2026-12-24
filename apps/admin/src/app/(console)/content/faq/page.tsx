import type { Metadata } from 'next';
import { FaqList } from '@/components/custom/content-manager/faq';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Česta pitanja' };

const Page = () => (
  <>
    <PageHeader
      title="Česta pitanja"
      description="Na sajtu se vide samo objavljena pitanja, po kategoriji i redosledu."
    />
    <FaqList />
  </>
);

export default Page;
