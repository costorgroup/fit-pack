import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getLocale, pageMetadata } from '@/lib/i18n/server';
import { getActiveLegal } from '@/lib/legal';

const META = {
  sr: { title: 'Uslovi korišćenja', description: 'Uslovi korišćenja usluge FitPack.' },
  en: { title: 'Terms of use', description: 'Terms of use of the FitPack service.' },
};

export const generateMetadata = () => pageMetadata('/terms', META);

const Page = async () => (
  <PageContainer>
    <LegalArticle
      document={await getActiveLegal('terms')}
      fallbackTitle={META[await getLocale()].title}
      historyHref="/legal/terms/versions"
    />
  </PageContainer>
);

export default Page;
