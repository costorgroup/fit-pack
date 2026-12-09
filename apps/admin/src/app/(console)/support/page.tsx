import type { Metadata } from 'next';
import { PageHeader } from '@/components/custom/page-header';
import { SupportInbox } from '@/components/custom/support-inbox';

export const metadata: Metadata = { title: 'Podrška' };

const Page = () => (
  <>
    <PageHeader
      title="Podrška"
      description="E-pošta na podrska@ i poruke iz aplikacije. Prepiske bez odgovora su na vrhu."
    />
    <SupportInbox />
  </>
);

export default Page;
