// Self-hosted brand fonts (DM Sans, Poppins, M PLUS U).
import '@fitpack/ui-web/fonts';
import { WebProviders } from '@fitpack/ui-web';
import { neutrals } from '@fitpack/theme';
import { ThemeHead } from '@fitpack/ui-web/server';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ConsentRoot } from '@/components/custom/consent-root';
import { SiteLocaleProvider } from '@/components/custom/locale-provider';
import { SiteFooter } from '@/components/custom/site-footer';
import { SiteHeader } from '@/components/custom/site-header';
import { SiteMain, SiteShell } from '@/components/custom/site-shell';
import { TopBar } from '@/components/custom/top-bar';
import { getBrand } from '@/lib/brand';
import { getRegisterUrl } from '@/lib/features';
import { siteEnv } from '@/lib/env';
import { HTML_LANG } from '@/lib/i18n/locale';
import { getLocale } from '@/lib/i18n/server';
import { externalRoutes } from '@/lib/routes';

const TEXT = {
  sr: {
    title: 'zdravi obroci na tvojoj adresi',
    description:
      'Zdravi obroci po tvojoj ishrani i kalorijama, sa dostavom jednom dnevno u Kragujevcu.',
    ogLocale: 'sr_RS',
  },
  en: {
    title: 'healthy meals at your door',
    description: 'Healthy meals for your diet and calories, delivered once a day in Kragujevac.',
    ogLocale: 'en_GB',
  },
};

export const generateMetadata = async (): Promise<Metadata> => {
  const brand = await getBrand();
  const text = TEXT[await getLocale()];
  return {
    metadataBase: new URL(siteEnv.siteUrl),
    title: {
      default: `${brand.companyName} — ${text.title}`,
      template: `%s · ${brand.companyName}`,
    },
    description: text.description,
    openGraph: { type: 'website', locale: text.ogLocale, siteName: brand.companyName },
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
  const locale = await getLocale();
  return (
    <html lang={HTML_LANG[locale]} suppressHydrationWarning>
      <head>
        <ThemeHead accentHex={brand.accentHex} />
      </head>
      <body>
        <SiteLocaleProvider locale={locale}>
          <WebProviders>
            <ConsentRoot>
              <SiteShell>
                <TopBar phone={brand.supportPhone} />
                <SiteHeader
                  companyName={brand.companyName}
                  phone={brand.supportPhone}
                  registerUrl={registerUrl}
                  loginUrl={externalRoutes.login}
                  appStoreUrl={brand.appStoreUrl}
                  playStoreUrl={brand.playStoreUrl}
                />
                <SiteMain>{children}</SiteMain>
                <SiteFooter
                  companyName={brand.companyName}
                  channels={brand}
                  appStoreUrl={brand.appStoreUrl}
                  playStoreUrl={brand.playStoreUrl}
                />
              </SiteShell>
            </ConsentRoot>
          </WebProviders>
        </SiteLocaleProvider>
      </body>
    </html>
  );
};

export default RootLayout;
