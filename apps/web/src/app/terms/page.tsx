import type { Metadata, Route } from 'next';
import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getActiveLegal } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Uslovi korišćenja',
  description: 'Uslovi korišćenja usluge FitPack.',
  alternates: { canonical: '/terms' },
};

export const revalidate = 60;

const Page = async () => (
  <PageContainer>
    <LegalArticle
      document={await getActiveLegal('terms')}
      fallbackTitle="Uslovi korišćenja"
      historyHref={'/legal/terms/versions' as Route}
    />
  </PageContainer>
);

export default Page;
