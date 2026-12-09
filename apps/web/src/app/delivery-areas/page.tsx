import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Zone dostave',
  description: 'Gde dostavljamo u Kragujevcu i kako izgleda termin dostave.',
  alternates: { canonical: '/delivery-areas' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('delivery-areas')} fallbackTitle="Zone dostave" />
  </PageContainer>
);

export default Page;
