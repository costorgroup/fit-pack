import type { Metadata } from 'next';
import { SupportCenter } from '@/components/custom/support-center';

export const metadata: Metadata = { title: 'Podrška' };

const Page = () => <SupportCenter />;

export default Page;
