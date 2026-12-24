import type { Metadata } from 'next';
import { KitchenClosures } from '@/components/custom/kitchen-schedule';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Neradni dani' };

const Page = () => (
  <>
    <PageHeader
      title="Neradni dani"
      description="Tih dana nema obroka ni dostave; dani se pomeraju na kraj paketa."
    />
    <KitchenClosures />
  </>
);

export default Page;
