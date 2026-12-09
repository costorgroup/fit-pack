import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Hrana i bezbednost',
  description: 'Kako pripremamo, čuvamo i dostavljamo obroke.',
  alternates: { canonical: '/food-safety' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('food-safety')} fallbackTitle="Hrana i bezbednost" />
  </PageContainer>
);

export default Page;
