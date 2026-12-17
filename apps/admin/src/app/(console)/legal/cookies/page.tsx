import type { Metadata } from 'next';
import { CookieRegistry } from '@/components/custom/cookie-admin/registry';

export const metadata: Metadata = { title: 'Registar kolačića' };

const Page = () => <CookieRegistry />;

export default Page;
