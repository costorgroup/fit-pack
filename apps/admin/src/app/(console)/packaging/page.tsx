import type { Metadata } from 'next';
import { PackagingManager } from '@/components/custom/packaging-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Ambalaža' };

const Page = () => (
  <>
    <PageHeader
      title="Ambalaža"
      description="Ambalaža za porcije, cena po komadu i potvrda za kontakt sa hranom."
    />
    <PackagingManager />
  </>
);

export default Page;
