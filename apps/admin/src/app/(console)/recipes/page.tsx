import type { Metadata } from 'next';
import { RecipeList } from '@/components/custom/recipe-list';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Recepti' };

const Page = () => (
  <>
    <PageHeader
      title="Recepti"
      description="Verzionisani recepti: nacrt → pregled → odobrenje. Odobrene verzije se ne menjaju."
    />
    <RecipeList />
  </>
);

export default Page;
