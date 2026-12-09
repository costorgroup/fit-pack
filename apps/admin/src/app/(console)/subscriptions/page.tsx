import type { Metadata } from 'next';
import { PageHeader } from '@/components/custom/page-header';
import { SubscriptionList } from '@/components/custom/subscription-list';

export const metadata: Metadata = { title: 'Pretplate' };

const Page = () => (
  <>
    <PageHeader
      title="Pretplate"
      description="Kupljeni dani, raspored i obroci koji traže pažnju."
    />
    <SubscriptionList />
  </>
);

export default Page;
