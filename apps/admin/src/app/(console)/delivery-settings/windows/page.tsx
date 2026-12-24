import type { Metadata } from 'next';
import { DeliveryWindows } from '@/components/custom/delivery-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Periodi i termini' };

const Page = () => (
  <>
    <PageHeader
      title="Periodi i termini"
      description="Period je jedna dostava sa navedenim obrocima. Termin je okvir od oko dva sata, ne tačno vreme dolaska."
    />
    <DeliveryWindows />
  </>
);

export default Page;
