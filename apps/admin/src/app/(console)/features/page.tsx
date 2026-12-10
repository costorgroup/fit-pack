import type { Metadata } from 'next';
import { FeatureSwitches } from '@/components/custom/feature-switches';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Funkcije' };

const Page = () => (
  <>
    <PageHeader
      title="Funkcije"
      description="Uključivanje i isključivanje tehničkih funkcija. Izmena važi odmah i beleži se."
    />
    <FeatureSwitches />
  </>
);

export default Page;
