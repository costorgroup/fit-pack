import { CmsArticle } from '@/components/custom/cms-article';
import { HowItWorks } from '@/components/custom/how-it-works';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';
import { getRegisterUrl } from '@/lib/features';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/how-it-works', {
    sr: {
      title: 'Kako funkcioniše',
      description: 'Izbor plana, obroka i termina, rokovi za izmene i dostava.',
    },
    en: {
      title: 'How it works',
      description: 'Choosing a plan, meals and a time slot, deadlines for changes and delivery.',
    },
  });

const Page = async () => {
  const [page, registerUrl] = await Promise.all([getPage('how-it-works'), getRegisterUrl()]);
  return (
    <PageContainer>
      {page ? (
        <HowItWorks page={page} registerUrl={registerUrl} />
      ) : (
        <CmsArticle page={null} fallbackTitle="Kako funkcioniše" />
      )}
    </PageContainer>
  );
};

export default Page;
