import type { Metadata } from 'next';
import { AccountDetails } from '@/components/custom/profile-cards';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Lični podaci' };

const Page = () => (
  <ProfileSection
    title="Lični podaci"
    description="Ime i telefon za dostavu; e-pošta je vaša prijava."
  >
    <AccountDetails />
  </ProfileSection>
);

export default Page;
