import type { Metadata } from 'next';
import { CitySettings } from '@/components/custom/geography-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Gradovi' };

const Page = () => (
  <>
    <PageHeader
      title="Gradovi"
      description="Grad postaje vidljiv kupcima tek kad ispuni sve uslove za pokretanje."
    />
    <CitySettings />
  </>
);

export default Page;
