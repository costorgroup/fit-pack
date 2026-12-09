import type { Metadata } from 'next';
import { AllergenOverview } from '@/components/custom/allergen-overview';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Alergeni' };

const Page = () => (
  <>
    <PageHeader title="Alergeni" description="Regulisani alergeni i koliko ih namirnica sadrži." />
    <AllergenOverview />
  </>
);

export default Page;
