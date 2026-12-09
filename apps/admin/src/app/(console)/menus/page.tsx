import type { Metadata } from 'next';
import { MenuRotations } from '@/components/custom/menu-rotations';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Meniji' };

const Page = () => (
  <>
    <PageHeader
      title="Meniji"
      description="Meni svake kuhinje je rotacija od N dana koja se ponavlja. Objavljen meni je zaključan; izmene idu kroz kopiju."
    />
    <MenuRotations />
  </>
);

export default Page;
