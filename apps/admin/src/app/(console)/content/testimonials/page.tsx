import type { Metadata } from 'next';
import { TestimonialList } from '@/components/custom/content-manager/testimonials';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Utisci kupaca' };

const Page = () => (
  <>
    <PageHeader
      title="Utisci kupaca"
      description="Unosite samo prave izjave, uz pristanak kupca. Bez objavljenih utisaka taj deo se na sajtu ne vidi."
    />
    <TestimonialList />
  </>
);

export default Page;
