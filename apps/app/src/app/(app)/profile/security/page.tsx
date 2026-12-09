import type { Metadata } from 'next';
import { PasswordCard, SessionsCard } from '@/components/custom/profile-cards';
import { ProfileSection } from '@/components/custom/profile-section';

export const metadata: Metadata = { title: 'Lozinka i bezbednost' };

const Page = () => (
  <ProfileSection title="Lozinka i bezbednost">
    <PasswordCard />
    <SessionsCard />
  </ProfileSection>
);

export default Page;
