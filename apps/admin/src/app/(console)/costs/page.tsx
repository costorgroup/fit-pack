import type { Metadata } from 'next';
import { CostAssumptions } from '@/components/custom/cost-assumptions';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Troškovi i marže' };

const Page = () => (
  <>
    <PageHeader
      title="Troškovi i marže"
      description="Pretpostavke troškova po kuhinji koje koriste cenovnici za maržu doprinosa i operativnu maržu."
    />
    <CostAssumptions />
  </>
);

export default Page;
