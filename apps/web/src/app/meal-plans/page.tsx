import type { Metadata } from 'next';
import { PageContainer } from '@/components/custom/page-container';
import { PlanPricing } from '@/components/custom/plan-pricing';
import { getRegisterUrl } from '@/lib/features';
import { getPublicPlans } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Planovi obroka',
  description: 'Paketi obroka, trajanje, broj dana u nedelji i načini dostave.',
  // Same published prices as /pricing: point search engines at one URL.
  alternates: { canonical: '/pricing' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <PlanPricing plans={await getPublicPlans()} registerUrl={await getRegisterUrl()} />
  </PageContainer>
);

export default Page;
