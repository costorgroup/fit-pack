import { ModulePlaceholder } from '@fitpack/ui-web';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Ishrana i alergeni' };

const Page = () => (
  <ModulePlaceholder
    title="Ishrana i alergeni"
    description="Namirnice koje ne jedete i alergeni, vođeni odvojeno."
    phase={2}
  />
);

export default Page;
