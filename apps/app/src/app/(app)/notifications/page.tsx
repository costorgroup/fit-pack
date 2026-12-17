import type { Metadata } from 'next';
import { NotificationCenter } from '@/components/custom/notification-center';

export const metadata: Metadata = { title: 'Obaveštenja' };

const Page = () => <NotificationCenter />;

export default Page;
