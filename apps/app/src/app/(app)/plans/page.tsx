import { ModulePlaceholder } from '@fitpack/ui-web';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Planovi' };

const Page = () => (
  <ModulePlaceholder title="Planovi" description="Vaši aktivni i prethodni planovi." phase={4} />
);

export default Page;
