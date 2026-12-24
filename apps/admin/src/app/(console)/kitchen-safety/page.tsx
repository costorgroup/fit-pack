import type { Metadata } from 'next';
import { AllergenControls } from '@/components/custom/kitchen-safety';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Unakrsni kontakt' };

const Page = () => (
  <>
    <PageHeader
      title="Unakrsni kontakt"
      description="„Bez potvrđene kontrole“ blokira kupce sa tim alergenom; nepoznato stanje znači ručnu proveru."
    />
    <AllergenControls />
  </>
);

export default Page;
