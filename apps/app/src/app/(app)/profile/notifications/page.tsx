import type { Metadata } from 'next';
import { NotificationSettings } from '@/components/custom/profile-cards';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Obaveštenja' };

const Page = () => (
  <ProfileSection title="Obaveštenja">
    <NotificationSettings />
  </ProfileSection>
);

export default Page;
