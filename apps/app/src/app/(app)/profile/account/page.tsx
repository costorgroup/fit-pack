import type { Metadata } from 'next';
import { AccountDetails, CityCard } from '@/components/custom/profile-cards';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Lični podaci' };

const Page = () => (
  <ProfileSection
    title="Lični podaci"
    description="Ime, telefon i grad dostave; e-pošta je vaša prijava."
  >
    <AccountDetails />
    <CityCard />
  </ProfileSection>
);

export default Page;
