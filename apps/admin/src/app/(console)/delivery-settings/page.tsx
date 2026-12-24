import type { Metadata } from 'next';
import { DeliveryModes } from '@/components/custom/delivery-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Načini dostave' };

const Page = () => (
  <>
    <PageHeader
      title="Načini dostave"
      description="Obrok ide u način dostave samo ako mu je potvrđeni rok čuvanja bar toliki koliki je ovde minimum."
    />
    <DeliveryModes />
  </>
);

export default Page;
