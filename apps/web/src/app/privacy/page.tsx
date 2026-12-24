import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getLocale, pageMetadata } from '@/lib/i18n/server';
import { getActiveLegal } from '@/lib/legal';

const META = {
  sr: { title: 'Politika privatnosti', description: 'Koje podatke obrađujemo i zašto.' },
  en: { title: 'Privacy policy', description: 'Which data we process and why.' },
};

export const generateMetadata = () => pageMetadata('/privacy', META);

const Page = async () => (
  <PageContainer>
    <LegalArticle
      document={await getActiveLegal('privacy')}
      fallbackTitle={META[await getLocale()].title}
      historyHref="/legal/privacy/versions"
    />
  </PageContainer>
);

export default Page;
