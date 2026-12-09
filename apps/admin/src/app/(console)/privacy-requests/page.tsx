import type { Metadata } from 'next';
import { PrivacyQueue } from '@/components/custom/privacy-queue';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Zahtevi za privatnost' };

const Page = () => (
  <>
    <PageHeader title="Zahtevi za privatnost" description="Zahtevi kupaca za brisanje naloga." />
    <PrivacyQueue />
  </>
);

export default Page;
