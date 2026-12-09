import type { Metadata } from 'next';
import { NutritionProgress } from '@/components/custom/nutrition-progress';

export const metadata: Metadata = { title: 'Moji ciljevi' };

const Page = () => <NutritionProgress />;

export default Page;
