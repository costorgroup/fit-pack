import type { Metadata } from 'next';
import { BillingHistory } from '@/components/custom/billing-history';

export const metadata: Metadata = { title: 'Plaćanja' };

const Page = () => <BillingHistory />;

export default Page;
