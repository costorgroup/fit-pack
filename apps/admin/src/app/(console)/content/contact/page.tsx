import type { Metadata } from 'next';
import { ContactChannels } from '@/components/custom/content-manager/contact-channels';
import { PageHeader } from '@/components/custom/page-header';

export const metadata: Metadata = { title: 'Kontakt i mreže' };

const Page = () => (
  <>
    <PageHeader
      title="Kontakt i mreže"
      description="Telefon, mreže i linkovi za aplikaciju. Na sajtu se vide nekoliko minuta posle izmene."
    />
    <ContactChannels />
  </>
);

export default Page;
