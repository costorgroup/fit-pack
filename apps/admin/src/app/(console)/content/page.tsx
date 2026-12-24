import type { Metadata } from 'next';
import { PageList } from '@/components/custom/content-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Stranice' };

const Page = () => (
  <>
    <PageHeader
      title="Stranice"
      description="Tekstovi strana na sajtu. Pravne dokumente uređujete u delu „Pravno“."
    />
    <PageList />
  </>
);

export default Page;
