import type { Metadata } from 'next';
import { RecipeOverview } from '@/components/custom/recipe-overview';

export const metadata: Metadata = { title: 'Recept' };

const Page = async ({ params }: PageProps<'/recipes/[id]'>) => {
  const { id } = await params;
  return <RecipeOverview recipeId={id} />;
};

export default Page;
