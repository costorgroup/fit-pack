import type { Metadata, Route } from 'next';
import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getActiveLegal } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Politika kolačića',
  description: 'Koje kolačiće i druge tehnologije koristimo.',
  alternates: { canonical: '/cookies' },
};

export const revalidate = 60;

const Page = async () => (
  <PageContainer>
    <LegalArticle
      document={await getActiveLegal('cookies')}
      fallbackTitle="Politika kolačića"
      historyHref={'/legal/cookies/versions' as Route}
    />
  </PageContainer>
);

export default Page;
