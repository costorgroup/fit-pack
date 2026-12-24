import { CmsArticle } from '@/components/custom/cms-article';
import { PageContainer } from '@/components/custom/page-container';
import { getPages } from '@/lib/content';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/blog', {
    sr: { title: 'Blog', description: 'Vesti i tekstovi o ishrani i usluzi.' },
    en: { title: 'Blog', description: 'News and articles about food and the service.' },
  });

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
