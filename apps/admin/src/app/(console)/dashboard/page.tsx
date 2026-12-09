import type { Metadata } from 'next';
import { DashboardView } from './dashboard-view';

export const metadata: Metadata = { title: 'Kontrolna tabla' };

const DashboardPage = () => <DashboardView />;

export default DashboardPage;
