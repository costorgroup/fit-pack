import type { Metadata } from 'next';
import { CustomerDeliveries } from '@/components/custom/customer-deliveries';

export const metadata: Metadata = { title: 'Dostave' };

const Page = () => <CustomerDeliveries />;

export default Page;
