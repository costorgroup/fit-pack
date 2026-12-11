import { FeatureGrid } from '@/components/custom/feature-grid';
import { HomeHero } from '@/components/custom/home-hero';
import { DELIVERY_MODE_FEATURES, TRUST_FEATURES } from '@/content/home';
import { getBrand } from '@/lib/brand';
import { getRegisterUrl } from '@/lib/features';

const HomePage = async () => {
  const brand = await getBrand();
  return (
    <>
      <HomeHero
        registerUrl={await getRegisterUrl()}
        appStoreUrl={brand.appStoreUrl}
        playStoreUrl={brand.playStoreUrl}
      />
      <FeatureGrid
        title="Tri načina dostave"
        intro="Dostupnost načina dostave zavisi od vaše adrese, izabranih obroka i kapaciteta kuhinje. Tačne opcije i cenu vidite pre plaćanja."
        features={DELIVERY_MODE_FEATURES}
      />
      <FeatureGrid title="Zašto je drugačije" features={TRUST_FEATURES} />
    </>
  );
};

export default HomePage;
