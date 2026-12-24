import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';
import { getLocale, pageMetadata } from '@/lib/i18n/server';

const META = {
  sr: { title: 'O nama', description: 'Ko stoji iza usluge.' },
  en: { title: 'About us', description: 'Who is behind the service.' },
};

export const generateMetadata = () => pageMetadata('/about', META);

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('about')} fallbackTitle={META[await getLocale()].title} />
  </PageContainer>
);

export default Page;
