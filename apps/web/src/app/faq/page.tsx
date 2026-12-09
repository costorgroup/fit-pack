import type { Metadata } from 'next';
import { FaqList } from '@/components/custom/faq-list';
import { PageContainer } from '@/components/custom/page-container';
import { getFaq } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Česta pitanja',
  description: 'Odgovori na najčešća pitanja o planovima, dostavi i plaćanju.',
  alternates: { canonical: '/faq' },
};

export const revalidate = 300;

const Page = async () => (
  <PageContainer>
    <FaqList entries={await getFaq()} />
  </PageContainer>
);

export default Page;
