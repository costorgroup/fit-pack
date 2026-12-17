import type { Metadata } from 'next';
import { AnnouncementManager } from '@/components/custom/announcement-manager';

export const metadata: Metadata = { title: 'Obaveštenja' };

const Page = () => <AnnouncementManager />;

export default Page;
