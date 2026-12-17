import type { Metadata } from 'next';
import { CookieCategoryManager } from '@/components/custom/cookie-admin/categories';

export const metadata: Metadata = { title: 'Kategorije kolačića' };

const Page = () => <CookieCategoryManager />;

export default Page;
