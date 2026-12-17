import type { Metadata } from 'next';
import { ConsentPublisher } from '@/components/custom/cookie-admin/publish';

export const metadata: Metadata = { title: 'Objava i istorija saglasnosti' };

const Page = () => <ConsentPublisher />;

export default Page;
