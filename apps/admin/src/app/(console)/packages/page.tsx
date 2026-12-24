import type { Metadata } from 'next';
import { PackageList } from '@/components/custom/package-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Paketi' };

const Page = () => (
  <>
    <PageHeader
      title="Paketi"
      description="Koji obroci čine dan u svakom paketu. Cene se zadaju u cenovnicima."
    />
    <PackageList />
  </>
);

export default Page;
