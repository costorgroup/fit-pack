import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { CitySwitcher } from '@/components/custom/city-switcher';
import { PageContainer } from '@/components/custom/page-container';
import { PublicMenu } from '@/components/custom/public-menu';
import { NOTE_COOKIE } from '@/components/custom/public-menu/data';
import { getRegisterUrl } from '@/lib/features';
import { getPublicMenu, getPublicPrograms, resolveCity } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Nedeljni meni',
  description: 'Objavljeni obroci sa sastojcima, alergenima i nutritivnim vrednostima.',
  alternates: { canonical: '/weekly-menu' },
};

export const revalidate = 300;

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
        noteHidden={(await cookies()).has(NOTE_COOKIE)}
      />
    </PageContainer>
  );
};

export default Page;
