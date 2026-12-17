// Self-hosted brand fonts (DM Sans, Poppins, M PLUS U).
import '@fitpack/ui-web/fonts';
import { WebProviders } from '@fitpack/ui-web';
import { neutrals } from '@fitpack/theme';
import { ThemeHead } from '@fitpack/ui-web/server';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ConsentRoot } from '@/components/custom/consent-root';
import { SiteFooter } from '@/components/custom/site-footer';
import { SiteHeader } from '@/components/custom/site-header';
import { SiteMain, SiteShell } from '@/components/custom/site-shell';
import { getBrand } from '@/lib/brand';
import { getRegisterUrl } from '@/lib/features';
import { siteEnv } from '@/lib/env';
import { externalRoutes } from '@/lib/routes';

export const generateMetadata = async (): Promise<Metadata> => {
  const brand = await getBrand();
  return {
    metadataBase: new URL(siteEnv.siteUrl),
    title: {
      default: `${brand.companyName} — planirani obroci`,
      template: `%s · ${brand.companyName}`,
    },
    description:
      'Pretplata na pripremljene obroke sa dostavom u dvočasovnim terminima u Kragujevcu.',
    openGraph: { type: 'website', locale: 'sr_RS', siteName: brand.companyName },
    robots: siteEnv.indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: neutrals.light.background },
    { media: '(prefers-color-scheme: dark)', color: neutrals.dark.background },
  ],
};

const RootLayout = async ({ children }: { children: ReactNode }) => {
  const brand = await getBrand();
  const registerUrl = await getRegisterUrl();
  return (
    <html lang="sr-Latn" suppressHydrationWarning>
      <head>
        <ThemeHead accentHex={brand.accentHex} />
      </head>
      <body>
        <WebProviders>
          <ConsentRoot>
            <SiteShell>
              <SiteHeader
                companyName={brand.companyName}
                registerUrl={registerUrl}
                loginUrl={externalRoutes.login}
                appStoreUrl={brand.appStoreUrl}
                playStoreUrl={brand.playStoreUrl}
              />
              <SiteMain>{children}</SiteMain>
              <SiteFooter
                companyName={brand.companyName}
                appStoreUrl={brand.appStoreUrl}
                playStoreUrl={brand.playStoreUrl}
              />
            </SiteShell>
          </ConsentRoot>
        </WebProviders>
      </body>
    </html>
  );
};

export default RootLayout;
