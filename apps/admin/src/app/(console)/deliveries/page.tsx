import type { Metadata } from 'next';
import { DeliveryBoard } from '@/components/custom/delivery-board';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Dostave' };

const Page = () => (
  <>
    <PageHeader
      title="Dostave"
      description="Pošiljke po danu otpreme i terminu, neuspele dostave i pregled operacija."
    />
    <DeliveryBoard />
  </>
);

export default Page;
