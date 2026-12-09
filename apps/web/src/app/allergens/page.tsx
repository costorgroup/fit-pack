import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Politika alergena',
  description: 'Kako postupamo sa alergenima i unakrsnim kontaktom.',
  alternates: { canonical: '/allergens' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('allergen-policy')} fallbackTitle="Politika alergena" />
  </PageContainer>
);

export default Page;
