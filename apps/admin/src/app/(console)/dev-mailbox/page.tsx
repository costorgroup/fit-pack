import type { Metadata } from 'next';
import { DevMailbox } from '@/components/custom/dev-mailbox';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Razvojno sanduče' };

const Page = () => (
  <>
    <PageHeader
      title="Razvojno sanduče"
      description="Poruke koje bi sistem poslao (samo razvojno okruženje)."
    />
    <DevMailbox />
  </>
);

export default Page;
