import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Kolačići',
  description: 'Koje kolačiće koristimo.',
  alternates: { canonical: '/cookies' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('cookies')} fallbackTitle="Kolačići" />
  </PageContainer>
);

export default Page;
