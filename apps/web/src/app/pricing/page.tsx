import type { Metadata } from 'next';
import { CitySwitcher } from '@/components/custom/city-switcher';
import { PageContainer } from '@/components/custom/page-container';
import { PlanPricing } from '@/components/custom/plan-pricing';
import { getPublicPlans, resolveCity } from '@/lib/catalog';
import { siteEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Cene',
  description: 'Objavljene cene paketa obroka sa PDV-om, po trajanju i načinu dostave.',
  alternates: { canonical: '/pricing' },
};

export const revalidate = 300;

type TPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const Page = async ({ searchParams }: TPageProps) => {
  const { cities, current } = await resolveCity((await searchParams).grad);
  return (
    <PageContainer>
      <CitySwitcher cities={cities} current={current} path="/pricing" />
      <PlanPricing plans={await getPublicPlans(current)} appUrl={siteEnv.webAppUrl} />
    </PageContainer>
  );
};

export default Page;
