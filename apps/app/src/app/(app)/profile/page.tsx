import type { Metadata } from 'next';
import { SettingsHub } from '@/components/custom/settings-hub';

export const metadata: Metadata = { title: 'Profil' };

const Page = () => <SettingsHub />;

export default Page;
