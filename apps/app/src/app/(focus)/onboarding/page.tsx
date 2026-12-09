import type { Metadata } from 'next';
import { OnboardingFlow } from '@/components/custom/onboarding-flow';
import { getBrand } from '@/lib/brand';

export const metadata: Metadata = { title: 'Podešavanje plana' };

const Page = async () => {
  const { companyName } = await getBrand();
  return <OnboardingFlow companyName={companyName} />;
};

export default Page;
