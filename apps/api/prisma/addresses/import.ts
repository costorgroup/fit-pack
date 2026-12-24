/* eslint-disable no-console -- a command-line script reports to the terminal */
// Address suggestions (ADR 047): `pnpm db:addresses [city-slug]` replaces the streets and house
// numbers of a city with the current ones from OpenStreetMap. Safe to run again; takes a minute.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { pgPoolConfig } from '../../src/database/pg-pool-config.js';
import { groupAddresses, type TMapElement } from './group.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg(pgPoolConfig(process.env.DATABASE_URL!, process.env.DATABASE_CA_CERT)),
});

const SERVER = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const CHUNK = 5_000;
/** An answer with fewer houses is a broken one and must not replace the list. */
const MIN_HOUSES = 100;

const download = async (box: string) => {
  const query = `[out:json][timeout:90][bbox:${box}];
(way["highway"]["name"];nwr["addr:housenumber"]["addr:street"];
node["place"~"^(suburb|quarter|neighbourhood|village|town)$"]["name"];);
out tags center;`;
  const response = await fetch(SERVER, {
    method: 'POST',
    headers: { 'User-Agent': 'address-import/1.0' },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`Map server answered ${response.status}; try again later.`);
  return ((await response.json()) as { elements: TMapElement[] }).elements;
};

const main = async () => {
  const slug = process.argv[2] ?? 'kragujevac';
  const city = await prisma.city.findUniqueOrThrow({ where: { slug } });
  const { _min, _max } = await prisma.deliveryZone.aggregate({
    where: { isActive: true, serviceArea: { cityId: city.id } },
    _min: { minLat: true, minLng: true },
    _max: { maxLat: true, maxLng: true },
  });
  if (!_min.minLat) throw new Error(`${city.name} has no active delivery zone.`);
  const box = [_min.minLat, _min.minLng, _max.maxLat, _max.maxLng].join(',');
  const { streets, houses } = groupAddresses(await download(box), city.id);
  if (houses.length < MIN_HOUSES) throw new Error(`Only ${houses.length} houses; nothing changed.`);

  await prisma.$transaction(
    async (tx) => {
      await tx.cityStreet.deleteMany({ where: { cityId: city.id } });
      for (let i = 0; i < streets.length; i += CHUNK)
        await tx.cityStreet.createMany({ data: streets.slice(i, i + CHUNK) });
      for (let i = 0; i < houses.length; i += CHUNK)
        await tx.cityHouseNumber.createMany({ data: houses.slice(i, i + CHUNK) });
    },
    { timeout: 120_000 },
  );
  console.log(`${city.name}: ${streets.length} streets, ${houses.length} house numbers`);
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
