import { CitySwitcher } from '@/components/custom/city-switcher';
import { DeliveryZones } from '@/components/custom/delivery-zones';
import { PageContainer } from '@/components/custom/page-container';
import { getDeliveryZones, resolveCity } from '@/lib/catalog';
import { getPage } from '@/lib/content';
import { getRegisterUrl } from '@/lib/features';
import { pageMetadata } from '@/lib/i18n/server';

export const generateMetadata = () =>
  pageMetadata('/delivery-areas', {
    sr: {
      title: 'Zone dostave',
      description: 'Proveri na mapi da li dostavljamo na tvoju adresu i kako izgleda dostava.',
    },
    en: {
      title: 'Delivery areas',
      description: 'Check on the map whether we deliver to your address and how delivery works.',
    },
  });

type TPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const Page = async ({ searchParams }: TPageProps) => {
  const { cities, current } = await resolveCity((await searchParams).grad);
  const [zones, page, registerUrl] = await Promise.all([
    getDeliveryZones(current),
    getPage('delivery-areas'),
    getRegisterUrl(),
  ]);
  return (
    <PageContainer>
      <CitySwitcher cities={cities} current={current} path="/delivery-areas" />
      <DeliveryZones
        city={cities.find((c) => c.slug === current) ?? null}
        zones={zones}
        page={page}
        registerUrl={registerUrl}
      />
    </PageContainer>
  );
};

export default Page;
