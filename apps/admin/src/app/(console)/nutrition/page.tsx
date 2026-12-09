import type { Metadata } from 'next';
import { NutritionOverview } from '@/components/custom/nutrition-overview';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Nutritivne vrednosti' };

const Page = () => (
  <>
    <PageHeader
      title="Nutritivne vrednosti"
      description="Nutrijenti u deklaraciji i namirnice kojima nedostaju podaci."
    />
    <NutritionOverview />
  </>
);

export default Page;
