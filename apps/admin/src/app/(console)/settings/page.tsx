import type { Metadata } from 'next';
import { GeographySettings } from '@/components/custom/geography-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Gradovi i kuhinje' };

const Page = () => (
  <>
    <PageHeader
      title="Gradovi i kuhinje"
      description="Gradovi, oblasti i zone dostave, kuhinje sa kapacitetom i spremnost za pokretanje."
    />
    <GeographySettings />
  </>
);

export default Page;
