import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';
import { getLocale, pageMetadata } from '@/lib/i18n/server';

const META = {
  sr: {
    title: 'Reklamacije i otkazivanje',
    description: 'Kako prijaviti problem sa dostavom ili obrokom.',
  },
  en: {
    title: 'Complaints and cancellation',
    description: 'How to report a problem with a delivery or a meal.',
  },
};

export const generateMetadata = () => pageMetadata('/complaints', META);

const Page = async () => (
  <PageContainer>
    <CmsArticle page={await getPage('complaints')} fallbackTitle={META[await getLocale()].title} />
  </PageContainer>
);

export default Page;
