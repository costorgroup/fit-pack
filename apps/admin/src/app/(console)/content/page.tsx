import type { Metadata } from 'next';
import { ContentManager } from '@/components/custom/content-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Sadržaj sajta' };

const Page = () => (
  <>
    <PageHeader title="Sadržaj sajta" description="Stranice, pravni tekstovi i česta pitanja." />
    <ContentManager />
  </>
);

export default Page;
