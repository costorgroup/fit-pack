import { FaqList } from '@/components/custom/faq-list';
import { PageContainer } from '@/components/custom/page-container';
import { getFaq } from '@/lib/content';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/faq', {
    sr: {
      title: 'Česta pitanja',
      description: 'Odgovori na najčešća pitanja o planovima, dostavi i plaćanju.',
    },
    en: {
      title: 'FAQ',
      description: 'Answers to the most common questions about plans, delivery and payment.',
    },
  });

const Page = async () => (
  <PageContainer>
    <FaqList entries={await getFaq()} />
  </PageContainer>
);

export default Page;
