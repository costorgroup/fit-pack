import type { Metadata } from 'next';
import { CitySwitcher } from '@/components/custom/city-switcher';
import { PageContainer } from '@/components/custom/page-container';
import { PublicMenu } from '@/components/custom/public-menu';
import { getRegisterUrl } from '@/lib/features';
import { getPublicMenu, resolveCity } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Nedeljni meni',
  description: 'Objavljeni obroci sa sastojcima, alergenima i nutritivnim vrednostima.',
  alternates: { canonical: '/weekly-menu' },
};

export const revalidate = 300;

type TPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const Page = async ({ searchParams }: TPageProps) => {
  const { cities, current } = await resolveCity((await searchParams).grad);
  return (
    <PageContainer>
      <CitySwitcher cities={cities} current={current} path="/weekly-menu" />
      <PublicMenu menu={await getPublicMenu(current)} registerUrl={await getRegisterUrl()} />
    </PageContainer>
  );
};

export default Page;
