import type { Metadata } from 'next';
import { CutoffPolicies } from '@/components/custom/kitchen-schedule';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Rokovi za izmene' };

const Page = () => (
  <>
    <PageHeader
      title="Rokovi za izmene"
      description="Do kada kupci mogu da menjaju obroke, termin i adresu. Rok je ranije ako kuhinja tog dana ne radi."
    />
    <CutoffPolicies />
  </>
);

export default Page;
