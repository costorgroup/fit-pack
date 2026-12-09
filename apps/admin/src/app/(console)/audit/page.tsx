import type { Metadata } from 'next';
import { AuditTable } from '@/components/custom/audit-table';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Revizioni trag' };

const Page = () => (
  <>
    <PageHeader title="Revizioni trag" description="Nepromenljiv zapis osetljivih radnji." />
    <AuditTable />
  </>
);

export default Page;
