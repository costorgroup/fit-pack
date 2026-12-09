import type { Metadata } from 'next';
import { CalendarView } from '@/components/custom/calendar-view';

export const metadata: Metadata = { title: 'Kalendar' };

const Page = () => <CalendarView />;

export default Page;
