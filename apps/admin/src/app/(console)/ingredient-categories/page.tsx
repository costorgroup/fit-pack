import type { Metadata } from 'next';
import { IngredientCategoryManager } from '@/components/custom/ingredient-category-manager';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Kategorije namirnica' };

const Page = () => (
  <>
    <PageHeader
      title="Kategorije namirnica"
      description="Interna podela namirnica (meso, povrće, začini …) za pretragu, nabavku i skladište. Kupci je ne vide."
    />
    <IngredientCategoryManager />
  </>
);

export default Page;
