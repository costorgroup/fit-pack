import { AllergensPage } from '@/components/custom/allergens-page';
import { PageContainer } from '@/components/custom/page-container';
import { getAllergens, getPublicMenu } from '@/lib/catalog';
import { getPage } from '@/lib/content';
import { getRegisterUrl } from '@/lib/features';
import { getLocale, pageMetadata } from '@/lib/i18n/server';

const META = {
  sr: {
    title: 'Politika alergena',
    description: 'Kako postupamo sa alergenima i unakrsnim kontaktom.',
  },
  en: { title: 'Allergen policy', description: 'How we handle allergens and cross-contact.' },
};

export const generateMetadata = () => pageMetadata('/allergens', META);

const Page = async () => {
  const [page, allergens, menu, registerUrl] = await Promise.all([
    getPage('allergen-policy'),
    getAllergens(),
    getPublicMenu(),
    getRegisterUrl(),
  ]);
  // The menu repeats dishes from day to day.
  const options = (menu?.days ?? []).flatMap((d) => d.slots).flatMap((s) => s.options);
  const dishes = [...new Map(options.map((o) => [o.name, o])).values()];
  return (
    <PageContainer>
      <AllergensPage
        page={page}
        fallbackTitle={META[await getLocale()].title}
        allergens={allergens}
        dishes={dishes}
        registerUrl={registerUrl}
      />
    </PageContainer>
  );
};

export default Page;
