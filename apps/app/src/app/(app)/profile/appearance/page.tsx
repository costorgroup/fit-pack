import type { Metadata } from 'next';
import { AppearanceCard } from '@/components/custom/profile-cards';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Izgled' };

const Page = () => (
  <ProfileSection title="Izgled">
    <AppearanceCard />
  </ProfileSection>
);

export default Page;
