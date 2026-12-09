import type { Metadata } from 'next';
import { PackageManager } from '@/components/custom/package-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Paketi' };

const Page = () => (
  <>
    <PageHeader
      title="Paketi, trajanja i programi"
      description="Ponuda koju kupci biraju. Cene i marže su u cenovnicima."
    />
    <PackageManager />
  </>
);

export default Page;
