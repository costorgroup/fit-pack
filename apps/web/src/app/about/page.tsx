import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'O nama',
  description: 'Ko stoji iza usluge.',
  alternates: { canonical: '/about' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('about')} fallbackTitle="O nama" />
  </PageContainer>
);

export default Page;
