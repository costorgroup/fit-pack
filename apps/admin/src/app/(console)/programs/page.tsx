import type { Metadata } from 'next';
import { ProgramList } from '@/components/custom/package-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Programi ishrane' };

const Page = () => (
  <>
    <PageHeader
      title="Programi ishrane"
      description="Po programu se biraju podrazumevani obroci; kupci i dalje vide ceo meni. Nije medicinski program."
    />
    <ProgramList />
  </>
);

export default Page;
