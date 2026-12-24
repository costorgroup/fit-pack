import { ContactPage } from '@/components/custom/contact-page';
import { PageContainer } from '@/components/custom/page-container';
import { getBrand } from '@/lib/brand';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/contact', {
    sr: { title: 'Kontakt', description: 'Piši nam: pitanja o ishrani, dostavi i paketima.' },
    en: {
      title: 'Contact',
      description: 'Write to us: questions about diets, delivery and packages.',
    },
  });

const Page = async () => (
  <PageContainer>
    <ContactPage channels={await getBrand()} />
  </PageContainer>
);

export default Page;
