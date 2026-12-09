import type { Metadata } from 'next';
import { PageHeader } from '@/components/custom/page-header';
import { PriceBookList } from '@/components/custom/price-book-list';

export const metadata: Metadata = { title: 'Cenovnici' };

const Page = () => (
  <>
    <PageHeader
      title="Cenovnici"
      description="Bruto cene paketa po gradu, sa maržom za svaku cenu. Objavljen cenovnik se ne menja."
    />
    <PriceBookList />
  </>
);

export default Page;
