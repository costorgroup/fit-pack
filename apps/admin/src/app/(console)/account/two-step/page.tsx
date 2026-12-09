import type { Metadata } from 'next';
import { MfaSettings } from '@/components/custom/mfa-settings';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Potvrda u dva koraka · Moj nalog' };

const Page = () => (
  <>
    <PageHeader
      title="Potvrda u dva koraka"
      description="Kod iz aplikacije za potvrdu posle lozinke."
    />
    <MfaSettings />
  </>
);

export default Page;
