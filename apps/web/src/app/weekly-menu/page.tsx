import { cookies } from 'next/headers';
import { CitySwitcher } from '@/components/custom/city-switcher';
import { PageContainer } from '@/components/custom/page-container';
import { PublicMenu } from '@/components/custom/public-menu';
import { NOTE_COOKIES } from '@/components/custom/closable-note/data';
import { getRegisterUrl } from '@/lib/features';
import { getPublicMenu, getPublicPrograms, resolveCity } from '@/lib/catalog';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/weekly-menu', {
    sr: {
      title: 'Nedeljni meni',
      description: 'Objavljeni obroci sa sastojcima, alergenima i nutritivnim vrednostima.',
    },
    en: {
      title: 'Weekly menu',
      description: 'Published meals with ingredients, allergens and nutrition values.',
    },
  });

type TPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const Page = async ({ searchParams }: TPageProps) => {
  const { cities, current } = await resolveCity((await searchParams).grad);
  const [menu, programs, registerUrl] = await Promise.all([
    getPublicMenu(current),
    getPublicPrograms(),
    getRegisterUrl(),
  ]);
  return (
    <PageContainer>
      <CitySwitcher cities={cities} current={current} path="/weekly-menu" />
      <PublicMenu
        menu={menu}
        programs={programs}
        registerUrl={registerUrl}
        noteHidden={(await cookies()).has(NOTE_COOKIES.allergens)}
      />
    </PageContainer>
  );
};

export default Page;
