import type { Metadata } from 'next';
import { PromotionManager } from '@/components/custom/promotion-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Promocije' };

const Page = () => (
  <>
    <PageHeader
      title="Promocije"
      description="Promo kodovi sa ograničenjima i rokom. Popust nikad ne spušta cenu ispod minimalne marže."
    />
    <PromotionManager />
  </>
);

export default Page;
