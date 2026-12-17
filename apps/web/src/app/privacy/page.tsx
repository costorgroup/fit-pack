import type { Metadata, Route } from 'next';
import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getActiveLegal } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Politika privatnosti',
  description: 'Koje podatke obrađujemo i zašto.',
  alternates: { canonical: '/privacy' },
};

export const revalidate = 60;

const Page = async () => (
  <PageContainer>
    <LegalArticle
      document={await getActiveLegal('privacy')}
      fallbackTitle="Politika privatnosti"
      historyHref={'/legal/privacy/versions' as Route}
    />
  </PageContainer>
);

export default Page;
