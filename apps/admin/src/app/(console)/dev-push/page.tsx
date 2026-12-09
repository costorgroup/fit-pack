import type { Metadata } from 'next';
import { DevPushInbox } from '@/components/custom/dev-push-inbox';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Razvojna obaveštenja' };

const Page = () => (
  <>
    <PageHeader
      title="Razvojna obaveštenja"
      description="Obaveštenja koja bi stigla na telefone (samo razvojno okruženje)."
    />
    <DevPushInbox />
  </>
);

export default Page;
