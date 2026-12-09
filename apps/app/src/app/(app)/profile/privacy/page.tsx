import type { Metadata } from 'next';
import { PrivacyCard } from '@/components/custom/profile-cards';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Privatnost i podaci' };

const Page = () => (
  <ProfileSection title="Privatnost i podaci">
    <PrivacyCard />
  </ProfileSection>
);

export default Page;
