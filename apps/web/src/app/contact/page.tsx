import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getBrand } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'Kontakt',
  description: 'Kontakt podrške.',
  alternates: { canonical: '/contact' },
};

export const revalidate = 300;

const Page = async () => {
  const brand = await getBrand();
  const lines = [
    brand.supportEmail ? `- E-pošta: [${brand.supportEmail}](mailto:${brand.supportEmail})` : null,
    brand.supportPhone ? `- Telefon: ${brand.supportPhone}` : null,
  ].filter(Boolean);
  const body = [
    lines.length ? lines.join('\n') : 'Kontakt podrške uskoro objavljujemo.',
    '',
    'Kupci sa nalogom mogu izmenu ili problem sa dostavom da prijave i u aplikaciji (Kalendar → zahtev za izmenu). Odgovore na česta pitanja potražite na [stranici sa pitanjima](/faq).',
  ].join('\n');
  return (
    <PageContainer>
      <CmsArticle
        showMeta={false}
        fallbackTitle="Kontakt"
        page={{
          slug: 'contact',
          kind: 'PAGE',
          title: 'Kontakt',
          summary: `Podrška ${brand.companyName}`,
          body,
          version: 1,
          publishedAt: new Date(0).toISOString(),
          pendingLegalReview: false,
        }}
      />
    </PageContainer>
  );
};

export default Page;
