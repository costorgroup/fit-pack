import { CmsArticle } from '@/components/custom/cms-article';
import { FoodSafety } from '@/components/custom/food-safety';
import { PageContainer } from '@/components/custom/page-container';
import { getPage } from '@/lib/content';
import { getRegisterUrl } from '@/lib/features';
import { getLocale, pageMetadata } from '@/lib/i18n/server';

const META = {
  sr: { title: 'Hrana i bezbednost', description: 'Kako pripremamo, čuvamo i dostavljamo obroke.' },
  en: { title: 'Food and safety', description: 'How we prepare, store and deliver meals.' },
};

export const generateMetadata = () => pageMetadata('/food-safety', META);

const Page = async () => {
  const [page, registerUrl] = await Promise.all([getPage('food-safety'), getRegisterUrl()]);
  return (
    <PageContainer>
      {page ? (
        <FoodSafety page={page} registerUrl={registerUrl} />
      ) : (
        <CmsArticle page={null} fallbackTitle={META[await getLocale()].title} />
      )}
    </PageContainer>
  );
};

export default Page;
