import type { Metadata } from 'next';
import { PrivacyCard } from '@/components/custom/profile-cards';
import { LegalCard } from '@/components/custom/profile-cards/legal';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Privatnost i podaci' };

const Page = () => (
  <ProfileSection title="Privatnost i podaci">
    <PrivacyCard />
    <LegalCard />
  </ProfileSection>
);

export default Page;
