import { cookies } from 'next/headers';
import { CitySwitcher } from '@/components/custom/city-switcher';
import { NOTE_COOKIES } from '@/components/custom/closable-note/data';
import { PageContainer } from '@/components/custom/page-container';
import { PlanPricing } from '@/components/custom/plan-pricing';
import { getRegisterUrl } from '@/lib/features';
import { getPublicPlans, getPublicPrograms, resolveCity } from '@/lib/catalog';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/meal-plans', {
    sr: {
      title: 'Planovi i cene',
      description: 'Paketi obroka po ishrani i kalorijama, sa cenama po trajanju i PDV-om.',
    },
    en: {
      title: 'Plans and prices',
      description: 'Meal packages by diet and calories, with prices by length, VAT included.',
    },
  });

type TPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const Page = async ({ searchParams }: TPageProps) => {
  const { cities, current } = await resolveCity((await searchParams).grad);
  const [plans, programs, registerUrl, jar] = await Promise.all([
    getPublicPlans(current),
    getPublicPrograms(),
    getRegisterUrl(),
    cookies(),
  ]);
  return (
    <PageContainer>
      <CitySwitcher cities={cities} current={current} path="/meal-plans" />
      <PlanPricing
        plans={plans}
        programs={programs}
        registerUrl={registerUrl}
        noteHidden={jar.has(NOTE_COOKIES.delivery)}
      />
    </PageContainer>
  );
};

export default Page;
