// Self-hosted brand fonts (DM Sans, Poppins, M PLUS U).
import '@fitpack/ui-web/fonts';
import { WebProviders } from '@fitpack/ui-web';
import { ThemeHead } from '@fitpack/ui-web/server';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { getBrand } from '@/lib/brand';
import { ConsentProvider } from '@/providers/consent-provider';
import { QueryProvider } from '@/providers/query-provider';

export const generateMetadata = async (): Promise<Metadata> => {
  const { companyName } = await getBrand();
  return {
    title: { default: companyName, template: `%s · ${companyName}` },
    robots: { index: false, follow: false },
  };
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

const RootLayout = async ({ children }: { children: ReactNode }) => {
  const brand = await getBrand();
  return (
    <html lang="sr-Latn" suppressHydrationWarning>
      <head>
        <ThemeHead accentHex={brand.accentHex} />
      </head>
      <body>
        <WebProviders>
          <QueryProvider>
            <ConsentProvider>{children}</ConsentProvider>
          </QueryProvider>
        </WebProviders>
      </body>
    </html>
  );
};

export default RootLayout;
