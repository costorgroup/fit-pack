import type { Metadata } from 'next';
import { IngredientEditor } from '@/components/custom/ingredient-editor';

export const metadata: Metadata = { title: 'Namirnica' };

const Page = async ({ params }: PageProps<'/ingredients/[id]'>) => {
  const { id } = await params;
  return <IngredientEditor ingredientId={id} />;
};

export default Page;
