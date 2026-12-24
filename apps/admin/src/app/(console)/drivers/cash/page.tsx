import type { Metadata } from 'next';
import { CashSettlements } from '@/components/custom/fleet-and-cash';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Gotovina vozača' };

const Page = () => (
  <>
    <PageHeader
      title="Gotovina vozača"
      description="Očekivano je zbir naplata koje je vozač upisao. Razlika pri brojanju mora da se objasni."
    />
    <CashSettlements />
  </>
);

export default Page;
