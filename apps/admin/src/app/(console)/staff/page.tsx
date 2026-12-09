import type { Metadata } from 'next';
import { StaffManager } from '@/components/custom/staff-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Zaposleni' };

const Page = () => (
  <>
    <PageHeader
      title="Zaposleni"
      description="Pozivanje zaposlenih, uloge i pristup. Svaka promena se beleži u revizioni trag."
    />
    <StaffManager />
  </>
);

export default Page;
