import type { Metadata } from 'next';
import { KitchenSafety } from '@/components/custom/kitchen-safety';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Bezbednost kuhinje' };

const Page = () => (
  <>
    <PageHeader
      title="Bezbednost kuhinje"
      description="Kontrola alergena po kuhinji i potvrđeni rokovi čuvanja recepata. Bez ovih podataka obrok se ne nudi."
    />
    <KitchenSafety />
  </>
);

export default Page;
