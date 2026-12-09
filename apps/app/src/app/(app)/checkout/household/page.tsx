import type { Metadata } from 'next';
import { GroupCheckout } from '@/components/custom/group-checkout';

export const metadata: Metadata = { title: 'Plati za sve' };

const Page = () => <GroupCheckout />;

export default Page;
