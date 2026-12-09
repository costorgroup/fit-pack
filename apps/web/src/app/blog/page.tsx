import type { Metadata } from 'next';
import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPages } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Vesti i tekstovi o ishrani i usluzi.',
  alternates: { canonical: '/blog' },
};

export const revalidate = 300;

const Page = async () => {
  const posts = await getPages('BLOG');
  return (
    <PageContainer>
      {posts.length === 0 ? (
        <CmsArticle page={null} fallbackTitle="Blog" />
      ) : (
        posts.map((p) => <CmsArticle key={p.slug} page={p} fallbackTitle={p.title} />)
      )}
    </PageContainer>
  );
};

export default Page;
