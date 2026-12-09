import type { Metadata } from 'next';
import { PageContainer } from '@/components/custom/page-container';
import { PlanPricing } from '@/components/custom/plan-pricing';
import { getPublicPlans } from '@/lib/catalog';
import { siteEnv } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Planovi obroka',
  description: 'Paketi obroka, trajanje, broj dana u nedelji i načini dostave.',
  // Same published prices as /pricing: point search engines at one URL.
  alternates: { canonical: '/pricing' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <PlanPricing plans={await getPublicPlans()} appUrl={siteEnv.webAppUrl} />
  </PageContainer>
);

export default Page;
