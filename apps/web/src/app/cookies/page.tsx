import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getLocale, pageMetadata } from '@/lib/i18n/server';
import { getActiveLegal } from '@/lib/legal';

const META = {
  sr: { title: 'Politika kolačića', description: 'Koje kolačiće i druge tehnologije koristimo.' },
  en: { title: 'Cookie policy', description: 'Which cookies and other technologies we use.' },
};

export const generateMetadata = () => pageMetadata('/cookies', META);

const Page = async () => (
  <PageContainer>
    <LegalArticle
      document={await getActiveLegal('cookies')}
      fallbackTitle={META[await getLocale()].title}
      historyHref="/legal/cookies/versions"
    />
  </PageContainer>
);

export default Page;
