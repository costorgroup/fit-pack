// Legal documents and cookie registry (ADR 037), development seed.
//
// - Legal texts: the CMS legal drafts become UNPUBLISHED legal document drafts (once per type).
//   Nothing is published and nobody is recorded as having accepted anything: an administrator
//   reviews and publishes them in Admin › Pravno i privatnost.
// - Cookie registry: what the code actually stores (audited 2026-12-17), all strictly necessary.
//   FitPack uses no analytics, advertising or other optional technology, so no optional entry
//   is seeded. Entries are created once per name + technology; admin edits are never overwritten.
// - In development (not in tests) a first, necessary-only revision is published so the cookie
//   settings dialog lists the registry. It asks nobody for consent (there is nothing optional).
import { type PrismaClient, Prisma } from '../src/generated/prisma/client.js';
import { buildSnapshot, nextCategoryVersions } from '../src/modules/cookie-consent/snapshot.js';

const LEGAL_FROM_CMS = [
  { slug: 'terms', type: 'TERMS_AND_CONDITIONS' },
  { slug: 'privacy', type: 'PRIVACY_POLICY' },
  { slug: 'cookies', type: 'COOKIE_POLICY' },
] as const;

type TEntry = {
  name: string;
  label: string;
  provider: string;
  technology: 'HTTP_COOKIE' | 'LOCAL_STORAGE' | 'DEVICE_STORAGE';
  purpose: string;
  domain?: string;
  path?: string;
  durationUnit: 'MINUTES' | 'HOURS' | 'DAYS' | 'MONTHS' | 'PERSISTENT';
  durationValue?: number;
  applications: string[];
};

const NECESSARY_ENTRIES: TEntry[] = [
  {
    name: 'fp_at',
    label: 'Prijava kupca (kratkotrajni token)',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose:
      'Potvrđuje da ste prijavljeni u aplikaciji za kupce. HttpOnly i SameSite=Strict, postavlja ga samo API; JavaScript ga ne vidi.',
    domain: 'api.fitpack.rs',
    path: '/v1',
    durationUnit: 'MINUTES',
    durationValue: 15,
    applications: ['APP'],
  },
  {
    name: 'fp_rt',
    label: 'Prijava kupca (obnavljanje sesije)',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose:
      'Obnavlja prijavu bez ponovnog unosa lozinke; menja se pri svakoj upotrebi i poništava pri odjavi. HttpOnly, SameSite=Strict.',
    domain: 'api.fitpack.rs',
    path: '/v1/auth',
    durationUnit: 'DAYS',
    durationValue: 30,
    applications: ['APP'],
  },
  {
    name: 'fp_admin_at',
    label: 'Prijava zaposlenih (kratkotrajni token)',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose:
      'Potvrđuje prijavu u administraciju. HttpOnly, SameSite=Strict, odvojen od prijave kupca.',
    domain: 'api.fitpack.rs',
    path: '/v1',
    durationUnit: 'MINUTES',
    durationValue: 15,
    applications: ['ADMIN'],
  },
  {
    name: 'fp_admin_rt',
    label: 'Prijava zaposlenih (obnavljanje sesije)',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose: 'Obnavlja prijavu zaposlenih tokom smene. HttpOnly, SameSite=Strict.',
    domain: 'api.fitpack.rs',
    path: '/v1/auth',
    durationUnit: 'HOURS',
    durationValue: 12,
    applications: ['ADMIN'],
  },
  {
    name: 'fp-theme',
    label: 'Izabrana tema',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose:
      'Pamti svetlu, tamnu ili sistemsku temu koju ste sami izabrali, da bi se stranica odmah prikazala u njoj.',
    path: '/',
    durationUnit: 'MONTHS',
    durationValue: 12,
    applications: ['WEBSITE', 'APP', 'ADMIN'],
  },
  {
    name: 'fp-consent',
    label: 'Izbor kolačića',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose:
      'Pamti vaš izbor u podešavanjima kolačića (nasumični broj izbora i uključene kategorije), da vas ne pitamo ponovo.',
    path: '/',
    durationUnit: 'MONTHS',
    durationValue: 12,
    applications: ['WEBSITE', 'APP', 'ADMIN'],
  },
  {
    name: 'fp-active-person',
    label: 'Izabrana osoba u domaćinstvu',
    provider: 'FitPack',
    technology: 'LOCAL_STORAGE',
    purpose: 'Pamti za koga iz domaćinstva trenutno uređujete obroke („Prikaz za”).',
    durationUnit: 'PERSISTENT',
    applications: ['APP'],
  },
  {
    name: 'fitpack:hidden-announcements',
    label: 'Zatvorena obaveštenja',
    provider: 'FitPack',
    technology: 'LOCAL_STORAGE',
    purpose: 'Pamti obaveštenja koja ste zatvorili, da se traka ne bi ponovo pojavila.',
    durationUnit: 'PERSISTENT',
    applications: ['APP', 'ADMIN'],
  },
  {
    name: 'fp-plan-choice',
    label: 'Paket izabran na sajtu',
    provider: 'FitPack',
    technology: 'LOCAL_STORAGE',
    purpose:
      'Pamti ishranu, pol, kalorije i trajanje koje ste izabrali na sajtu, da bi bili popunjeni posle registracije.',
    durationUnit: 'DAYS',
    durationValue: 7,
    applications: ['APP'],
  },
  {
    name: 'fp-allergen-note',
    label: 'Zatvorena napomena o alergenima',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose: 'Pamti da ste zatvorili napomenu na nedeljnom meniju, da se ne bi ponovo pojavila.',
    path: '/',
    durationUnit: 'MONTHS',
    durationValue: 12,
    applications: ['WEBSITE'],
  },
  {
    name: 'fp-delivery-note',
    label: 'Zatvorena napomena o dostavi',
    provider: 'FitPack',
    technology: 'HTTP_COOKIE',
    purpose: 'Pamti da ste zatvorili napomenu uz cene paketa, da se ne bi ponovo pojavila.',
    path: '/',
    durationUnit: 'MONTHS',
    durationValue: 12,
    applications: ['WEBSITE'],
  },
  {
    name: 'fp.session.*',
    label: 'Prijava u mobilnoj aplikaciji',
    provider: 'FitPack',
    technology: 'DEVICE_STORAGE',
    purpose:
      'Tokeni prijave u zaštićenoj memoriji telefona (iOS Keychain / Android Keystore); brišu se pri odjavi.',
    durationUnit: 'DAYS',
    durationValue: 30,
    applications: ['MOBILE'],
  },
  {
    name: 'fp-theme-mode',
    label: 'Izabrana tema (telefon)',
    provider: 'FitPack',
    technology: 'DEVICE_STORAGE',
    purpose: 'Pamti temu koju ste izabrali u aplikaciji.',
    durationUnit: 'PERSISTENT',
    applications: ['MOBILE'],
  },
  {
    name: 'fp-push-*',
    label: 'Obaveštenja na telefonu',
    provider: 'FitPack',
    technology: 'DEVICE_STORAGE',
    purpose:
      'Pamti da li ste uključili obaveštenja i oznaku uređaja za njihovo slanje (koriste se samo za vaš nalog).',
    durationUnit: 'PERSISTENT',
    applications: ['MOBILE'],
  },
];

export const seedLegal = async (prisma: PrismaClient, options: { publishConsent: boolean }) => {
  // Legal drafts from the CMS pages (never published here).
  for (const { slug, type } of LEGAL_FROM_CMS) {
    const exists = await prisma.legalDocumentVersion.count({ where: { type, jurisdiction: 'RS' } });
    const page = await prisma.cmsPage.findUnique({ where: { slug } });
    if (exists > 0 || !page) continue;
    await prisma.legalDocumentVersion.create({
      data: {
        type,
        versionLabel: `nacrt-cms-v${page.version}`,
        title: page.title,
        content: page.body,
        status: 'DRAFT',
        provenance: `Preneto iz CMS stranice „${slug}” v${page.version} (bez pravnog pregleda)`,
      },
    });
  }

  const necessary = await prisma.cookieCategory.findUnique({ where: { key: 'necessary' } });
  if (!necessary) return;
  for (const entry of NECESSARY_ENTRIES) {
    const exists = await prisma.cookieDefinition.findFirst({
      where: { name: entry.name, technology: entry.technology },
    });
    if (exists) continue;
    await prisma.cookieDefinition.create({
      data: {
        categoryId: necessary.id,
        name: entry.name,
        label: entry.label,
        provider: entry.provider,
        party: 'FIRST_PARTY',
        technology: entry.technology,
        purpose: entry.purpose,
        domain: entry.domain ?? null,
        path: entry.path ?? null,
        durationUnit: entry.durationUnit,
        durationValue: entry.durationValue ?? null,
        applications: entry.applications,
      },
    });
  }

  if (!options.publishConsent) return;
  if ((await prisma.cookieConsentRevision.count()) > 0) return;
  const publisher = await prisma.user.findFirst({
    where: { roles: { some: { role: { code: 'SUPER_ADMIN' } } } },
    orderBy: { createdAt: 'asc' },
  });
  if (!publisher) return;
  const snapshot = buildSnapshot(
    await prisma.cookieCategory.findMany(),
    await prisma.cookieDefinition.findMany({ where: { archivedAt: null } }),
  );
  await prisma.cookieConsentRevision.create({
    data: {
      number: 1,
      snapshot: snapshot as unknown as Prisma.InputJsonValue,
      categoryVersions: nextCategoryVersions({}, snapshot, []),
      materialKeys: [],
      changeSummary:
        'Početna revizija iz razvojnog seed-a: samo neophodne tehnologije. Pre pokretanja proveriti sa advokatom.',
      publishedById: publisher.id,
    },
  });
};
