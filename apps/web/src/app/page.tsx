import { CtaCard } from '@/components/custom/cta-card';
import { HomeHero } from '@/components/custom/home-hero';
import {
  HomeApp,
  HomeColumn,
  HomeCompare,
  HomeCredits,
  HomeDelivery,
  HomeDishes,
  HomePackages,
  HomePageBody,
  HomeTestimonials,
} from '@/components/custom/home-sections';
import { getBrand } from '@/lib/brand';
import {
  getDeliveryZones,
  getPublicMenu,
  getPublicPlans,
  getPublicPrograms,
  resolveCity,
} from '@/lib/catalog';
import { getTestimonials } from '@/lib/content';
import { getRegisterUrl } from '@/lib/features';
import { localize } from '@/lib/i18n/locale';
import { getLocale } from '@/lib/i18n/server';

export const generateMetadata = async () => ({
  alternates: {
    canonical: localize('/', await getLocale()),
    languages: { 'sr-Latn': '/', en: '/en', 'x-default': '/' },
  },
});

const HomePage = async () => {
  const { cities, current } = await resolveCity(undefined);
  const [brand, registerUrl, menu, programs, plans, zones, testimonials] = await Promise.all([
    getBrand(),
    getRegisterUrl(),
    getPublicMenu(current),
    getPublicPrograms(),
    getPublicPlans(current),
    getDeliveryZones(current),
    getTestimonials(),
  ]);
  return (
    <>
      <HomeHero
        city={cities.find((c) => c.slug === current)?.name ?? 'Kragujevac'}
        appStoreUrl={brand.appStoreUrl}
        playStoreUrl={brand.playStoreUrl}
      />
      <HomePageBody>
        <HomeDishes menu={menu} programs={programs} />
        <HomeCompare companyName={brand.companyName} />
        <HomePackages plans={plans} />
        <HomeDelivery windows={plans?.windows} zones={zones} />
        <HomeApp
          menu={menu}
          programs={programs}
          companyName={brand.companyName}
          appStoreUrl={brand.appStoreUrl}
          playStoreUrl={brand.playStoreUrl}
        />
        <HomeTestimonials testimonials={testimonials} />
        <HomeColumn>
          <CtaCard registerUrl={registerUrl} />
          <HomeCredits menu={menu} programs={programs} />
        </HomeColumn>
      </HomePageBody>
    </>
  );
};

export default HomePage;
