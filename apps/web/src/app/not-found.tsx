import { PageContainer } from '@/components/custom/page-container';
import { getLocale } from '@/lib/i18n/server';

const TEXT = {
  sr: {
    title: 'Stranica nije pronađena',
    body: 'Proveri adresu ili se vrati na početnu stranu.',
  },
  en: { title: 'Page not found', body: 'Check the address or go back to the home page.' },
};

const NotFound = async () => {
  const text = TEXT[await getLocale()];
  return (
    <PageContainer>
      <h1>{text.title}</h1>
      <p>{text.body}</p>
    </PageContainer>
  );
};

export default NotFound;
