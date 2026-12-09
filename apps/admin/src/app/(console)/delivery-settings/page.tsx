import type { Metadata } from 'next';
import { DeliverySettings } from '@/components/custom/delivery-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Načini i termini dostave' };

const Page = () => (
  <>
    <PageHeader
      title="Načini i termini dostave"
      description="Po oblasti usluge: koji načini dostave se nude, koji obroci idu zajedno i u kojim dvosatnim terminima."
    />
    <DeliverySettings />
  </>
);

export default Page;
