import type { Metadata } from 'next';
import { LegalDocumentManager } from '@/components/custom/legal-documents';

export const metadata: Metadata = { title: 'Pravni dokumenti' };

const Page = () => <LegalDocumentManager />;

export default Page;
