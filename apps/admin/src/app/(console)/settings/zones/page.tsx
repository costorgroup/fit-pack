import type { Metadata } from 'next';
import { ZoneSettings } from '@/components/custom/service-area-panel';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Zone dostave' };

const Page = () => (
  <>
    <PageHeader
      title="Zone dostave"
      description="Adresa je u dostavi kada je unutar aktivne zone aktivne oblasti."
    />
    <ZoneSettings />
  </>
);

export default Page;
