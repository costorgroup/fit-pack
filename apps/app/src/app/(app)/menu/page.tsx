import type { Metadata } from 'next';
import { CustomerMenu } from '@/components/custom/customer-menu';

export const metadata: Metadata = { title: 'Meni' };

const Page = () => <CustomerMenu />;

export default Page;
