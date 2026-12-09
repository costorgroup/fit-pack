import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Reklamacije i otkazivanje',
  description: 'Kako prijaviti problem sa dostavom ili obrokom.',
  alternates: { canonical: '/complaints' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('complaints')} fallbackTitle="Reklamacije i otkazivanje" />
  </PageContainer>
);

export default Page;
