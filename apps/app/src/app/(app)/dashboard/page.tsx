import type { Metadata } from 'next';
import { DashboardOverview } from '@/components/custom/dashboard-overview';

export const metadata: Metadata = { title: 'Početna' };

const Page = () => <DashboardOverview />;

export default Page;
