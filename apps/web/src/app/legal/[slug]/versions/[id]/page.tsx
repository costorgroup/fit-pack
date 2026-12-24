import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalArticle } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getLocale } from '@/lib/i18n/server';
import { getLegalVersion, isLegalSlug, LEGAL_SLUGS } from '@/lib/legal';

type TProps = { params: Promise<{ slug: string; id: string }> };

export const generateMetadata = async ({ params }: TProps): Promise<Metadata> => {
  const { slug } = await params;
  return isLegalSlug(slug)
    ? { title: LEGAL_SLUGS[slug].title[await getLocale()], robots: { index: false, follow: true } }
    : {};
};

/** One published version, exactly as it was in force (versions never change). */
const Page = async ({ params }: TProps) => {
  const { slug, id } = await params;
  if (!isLegalSlug(slug)) notFound();
  const document = await getLegalVersion(id);
  if (!document || document.type !== LEGAL_SLUGS[slug].type) notFound();
  return (
    <PageContainer>
      <LegalArticle
        document={document}
        fallbackTitle={LEGAL_SLUGS[slug].title[await getLocale()]}
        historyHref={`/legal/${slug}/versions`}
        currentHref={`/${slug}`}
      />
    </PageContainer>
  );
};

export default Page;
