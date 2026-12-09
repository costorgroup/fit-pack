import type { Metadata } from 'next';
import { PageHeader } from '@/components/custom/page-header';
import { PromotionManager } from '@/components/custom/promotion-manager';

export const metadata: Metadata = { title: 'Promocije' };

const Page = () => (
  <>
    <PageHeader title="Promocije" description="Promo kodovi sa ograničenjima i rokom važenja." />
    <PromotionManager />
  </>
);

export default Page;
