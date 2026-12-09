import type { Metadata } from 'next';
import { PageHeader } from '@/components/custom/page-header';
import { PaymentSettings } from '@/components/custom/payment-settings';

export const metadata: Metadata = { title: 'Načini plaćanja' };

const Page = () => (
  <>
    <PageHeader
      title="Načini plaćanja"
      description="Uključivanje, ograničenja i tekstovi za kupce. Svaka izmena se beleži."
    />
    <PaymentSettings />
  </>
);

export default Page;
