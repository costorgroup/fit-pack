import type { Metadata } from 'next';
import { ChangeRequestQueue } from '@/components/custom/change-request-queue';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Zahtevi za izmenu' };

const Page = () => (
  <>
    <PageHeader
      title="Zahtevi za izmenu"
      description="Izmene posle roka i bezbednosne provere. Odobrenje pauze ili obroka se odmah izvršava, uz sva bezbednosna pravila."
    />
    <ChangeRequestQueue />
  </>
);

export default Page;
