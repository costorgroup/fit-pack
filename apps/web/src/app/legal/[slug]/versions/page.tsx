import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LegalHistory } from '@/components/custom/legal-article';
import { PageContainer } from '@/components/custom/page-container';
import { getLegalVersions, isLegalSlug, LEGAL_SLUGS } from '@/lib/legal';

type TProps = { params: Promise<{ slug: string }> };

export const revalidate = 60;

export const generateMetadata = async ({ params }: TProps): Promise<Metadata> => {
  const { slug } = await params;
  return isLegalSlug(slug) ? { title: `${LEGAL_SLUGS[slug].title}: verzije` } : {};
};

const Page = async ({ params }: TProps) => {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  return (
    <PageContainer>
      <LegalHistory
        title={LEGAL_SLUGS[slug].title}
        versions={await getLegalVersions(slug)}
        slug={slug}
      />
    </PageContainer>
  );
};

export default Page;
