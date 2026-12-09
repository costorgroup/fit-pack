import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Politika privatnosti',
  description: 'Koje podatke obrađujemo i zašto.',
  alternates: { canonical: '/privacy' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('privacy')} fallbackTitle="Politika privatnosti" />
  </PageContainer>
);

export default Page;
