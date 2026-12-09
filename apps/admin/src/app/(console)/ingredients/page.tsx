import type { Metadata } from 'next';
import { IngredientCatalog } from '@/components/custom/ingredient-catalog';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Namirnice' };

const Page = () => (
  <>
    <PageHeader
      title="Namirnice"
      description="Šifarnik namirnica: osnovna jedinica, iskoristivost, alergeni, nutritivne vrednosti i cene dobavljača."
    />
    <IngredientCatalog />
  </>
);

export default Page;
