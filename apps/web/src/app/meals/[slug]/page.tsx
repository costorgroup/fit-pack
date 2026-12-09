import { notFound } from 'next/navigation';

// Meal detail pages render published recipe versions (Phase 3). Until meals are published,
// every slug is genuinely not found.
const MealPage = async ({ params }: PageProps<'/meals/[slug]'>) => {
  await params;
  notFound();
};

export default MealPage;
