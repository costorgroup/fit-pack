import type { Metadata } from 'next';
import { RecipeVersionEditor } from '@/components/custom/recipe-version-editor';

export const metadata: Metadata = { title: 'Verzija recepta' };

const Page = async ({ params }: PageProps<'/recipes/[id]/versions/[versionId]'>) => {
  const { id, versionId } = await params;
  return <RecipeVersionEditor recipeId={id} versionId={versionId} />;
};

export default Page;
