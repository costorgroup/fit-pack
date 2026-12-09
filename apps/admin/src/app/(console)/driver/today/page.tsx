import type { Metadata } from 'next';
import { DriverRoute } from '@/components/custom/driver-route';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Današnja ruta' };

const Page = () => (
  <>
    <PageHeader title="Današnja ruta" description="Utovar, stajališta, naplata i predaja." />
    <DriverRoute />
  </>
);

export default Page;
