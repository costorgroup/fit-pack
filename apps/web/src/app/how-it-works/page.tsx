import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Kako funkcioniše',
  description: 'Izbor plana, obroka i termina, rokovi za izmene i dostava.',
  alternates: { canonical: '/how-it-works' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('how-it-works')} fallbackTitle="Kako funkcioniše" />
  </PageContainer>
);

export default Page;
