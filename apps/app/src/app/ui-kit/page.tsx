import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { UiKitShowcase } from '@/components/custom/ui-kit-showcase';

export const metadata: Metadata = { title: 'UI komponente' };

/** Development-only component gallery; not part of the production app. */
const UiKitPage = () => {
  if (process.env.NODE_ENV === 'production') notFound();
  return <UiKitShowcase />;
};

export default UiKitPage;
