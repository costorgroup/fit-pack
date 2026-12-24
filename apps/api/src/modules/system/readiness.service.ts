import { LEGAL_TYPE_LABELS } from '../legal/legal-rules.js';
import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { ReadinessDto, ReadinessItemDto } from './system.dto.js';

/**
 * Production readiness (spec §26, ADR 013): what the running system can verify about itself
 * (providers, security policy, legal review, kitchen approval, demo data, alerts) plus the
 * manual items from the launch checklist. Any BLOCKER means no real payments or food yet.
 */
@Injectable()
export class ReadinessService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  async check(): Promise<ReadinessDto> {
    const db = this.prisma;
    const items: ReadinessItemDto[] = [];
    const add = (i: ReadinessItemDto) => items.push(i);

    const providers: [keyof TAppConfig['providers'], string, string][] = [
      ['payment', 'Plaćanje karticom / IPS', 'Ugovor sa acquirer-om i IPS bankom'],
      ['fiscalization', 'Fiskalizacija (ESIR)', 'Ugovor sa ESIR provajderom i šema knjigovođe'],
      ['email', 'Slanje e-pošte', 'Transakcioni e-mail provajder (SPF/DKIM)'],
      ['maps', 'Mape i rute', 'OSRM server sa mapom Srbije (MAPS_PROVIDER=osrm)'],
    ];
    for (const [key, title, owner] of providers) {
      const dev = this.config.providers[key] === 'development';
      add({
        key: `provider-${key}`,
        area: 'Integracije',
        title,
        status: dev ? 'BLOCKER' : 'PASS',
        detail: dev
          ? 'Koristi se razvojni adapter — ništa se ne šalje stvarnom servisu.'
          : key === 'maps'
            ? `Provajder: OSRM (${this.config.osrmUrl}) — vremena vožnje bez saobraćaja uživo; pri ispadu se koristi označena procena.`
            : `Provajder: ${this.config.providers[key]}`,
        owner,
      });
    }

    const staff = await db.user.findMany({
      where: { status: 'ACTIVE', roles: { some: { role: { isStaff: true } } } },
      select: { mfa: { select: { enabledAt: true } } },
    });
    const enrolled = staff.filter((s) => s.mfa?.enabledAt).length;
    add({
      key: 'staff-mfa',
      area: 'Bezbednost',
      title: 'Potvrda u dva koraka za zaposlene',
      status: this.config.security.staffMfaRequired ? 'PASS' : 'BLOCKER',
      detail: `${this.config.security.staffMfaRequired ? 'Obavezna' : 'Nije obavezna (STAFF_MFA_REQUIRED=false)'} · uključilo ${enrolled} od ${staff.length} zaposlenih.`,
      owner: 'Tehnika',
    });
    add({
      key: 'metrics',
      area: 'Rad sistema',
      title: 'Metrike i upozorenja',
      status: this.config.metricsToken ? 'PASS' : 'WARN',
      detail: this.config.metricsToken
        ? 'GET /v1/metrics je uključen (zaštićen tokenom).'
        : 'METRICS_TOKEN nije podešen — metrike su isključene.',
      owner: 'Tehnika',
    });
    add({
      key: 'backups',
      area: 'Rad sistema',
      title: 'Rezervne kopije i proba vraćanja',
      status: 'MANUAL',
      detail:
        'Dnevne kopije + mesečna proba vraćanja po docs/ops-runbooks/backup-restore.md; upišite datum poslednje probe u kontrolnu listu.',
      owner: 'Tehnika',
    });
    add({
      key: 'load',
      area: 'Rad sistema',
      title: 'Test opterećenja',
      status: 'MANUAL',
      detail:
        'pnpm --filter @fitpack/api ops:load-test prema staging okruženju; cilj p95 < 300 ms za javne stranice i meni.',
      owner: 'Tehnika',
    });

    // Terms, privacy and cookie policies are versioned legal documents (ADR 037).
    const activeDocs = await db.legalDocumentVersion.findMany({
      where: { status: 'ACTIVE', jurisdiction: this.config.legal.jurisdiction },
    });
    for (const [type, title] of Object.entries(LEGAL_TYPE_LABELS)) {
      const doc = activeDocs.find((d) => d.type === type);
      add({
        key: `legal-${type}`,
        area: 'Pravno',
        title,
        status: doc?.legalReviewedAt ? 'PASS' : 'BLOCKER',
        detail: !doc
          ? 'Nijedna verzija nije na snazi (Admin › Pravno i privatnost › Pravni dokumenti). Otvaranje naloga u produkciji je zaključano.'
          : doc.legalReviewedAt
            ? `Verzija ${doc.versionLabel} · pregledao: ${doc.legalReviewer}`
            : `Verzija ${doc.versionLabel} je na snazi bez upisanog pravnog pregleda.`,
        owner: 'Advokat',
      });
    }
    const consentRevision = await db.cookieConsentRevision.findFirst({
      orderBy: { number: 'desc' },
    });
    add({
      key: 'cookie-consent',
      area: 'Pravno',
      title: 'Registar kolačića i podešavanja saglasnosti',
      status: consentRevision ? 'MANUAL' : 'BLOCKER',
      detail: consentRevision
        ? `Objavljena revizija ${consentRevision.number}. Proverite sa advokatom razvrstavanje svakog unosa pre pokretanja.`
        : 'Nijedna revizija nije objavljena: sajt prikazuje samo neophodne tehnologije bez popisa.',
      owner: 'Advokat',
    });

    const legal = await db.cmsPage.findMany({ where: { kind: 'LEGAL' } });
    for (const slug of ['allergen-policy', 'complaints']) {
      const p = legal.find((x) => x.slug === slug);
      add({
        key: `legal-${slug}`,
        area: 'Pravno',
        title: p?.title ?? `Pravni tekst „${slug}”`,
        status: p?.status === 'PUBLISHED' && p.legalReviewedAt ? 'PASS' : 'BLOCKER',
        detail: !p
          ? 'Tekst ne postoji.'
          : p.status !== 'PUBLISHED'
            ? 'Nije objavljen.'
            : p.legalReviewedAt
              ? `Pregledao: ${p.legalReviewer}`
              : 'Objavljen kao nacrt — čeka pravni pregled.',
        owner: 'Advokat',
      });
    }

    const kitchens = await db.kitchen.findMany({ where: { isActive: true } });
    for (const k of kitchens) {
      add({
        key: `kitchen-${k.id}`,
        area: 'Bezbednost hrane',
        title: `Odobrenje kuhinje „${k.name}”`,
        status: k.safetyStatus === 'APPROVED' ? 'PASS' : 'BLOCKER',
        detail: `Status: ${k.safetyStatus}`,
        owner: 'HACCP konsultant',
      });
    }
    const demoHolding = await db.recipeKitchenCapability.count({
      where: { revokedAt: null, evidence: { contains: 'DEMO' } },
    });
    add({
      key: 'holding',
      area: 'Bezbednost hrane',
      title: 'Validirano vreme čuvanja recepata',
      status: demoHolding ? 'BLOCKER' : 'PASS',
      detail: demoHolding
        ? `${demoHolding} validacija ima DEMO dokaz — potrebna stvarna validacija procesa.`
        : 'Sve validacije imaju dokaz.',
      owner: 'HACCP konsultant',
    });
    const demoAllergen = await db.kitchenAllergenCapability.count({
      where: { evidence: { contains: 'DEMO' } },
    });
    add({
      key: 'allergen-matrix',
      area: 'Bezbednost hrane',
      title: 'Matrica alergena kuhinje',
      status: demoAllergen ? 'BLOCKER' : 'PASS',
      detail: demoAllergen ? `${demoAllergen} stavki je DEMO procena.` : 'Matrica ima dokaze.',
      owner: 'HACCP konsultant',
    });
    const demo =
      (await db.kitchen.count({ where: { name: { contains: 'DEMO' } } })) +
      (await db.deliveryZone.count({ where: { name: { contains: 'DEMO' } } }));
    add({
      key: 'demo-data',
      area: 'Podaci',
      title: 'Demo podaci uklonjeni',
      status: demo ? 'BLOCKER' : 'PASS',
      detail: demo
        ? 'Postoje DEMO kuhinje/zone; produkcijska baza se puni stvarnim podacima, bez demo seed-a.'
        : 'Nema demo podataka.',
      owner: 'Operacije',
    });
    const zones = await db.deliveryZone.count();
    add({
      key: 'zones',
      area: 'Podaci',
      title: 'Stvarne zone dostave za Kragujevac',
      status: zones && !demo ? 'PASS' : 'BLOCKER',
      detail: `${zones} zona u bazi.`,
      owner: 'Operacije',
    });

    const methods = await db.paymentMethodConfig.count({ where: { isEnabled: true } });
    add({
      key: 'payment-methods',
      area: 'Finansije',
      title: 'Uključeni načini plaćanja',
      status: methods ? 'PASS' : 'WARN',
      detail: `${methods} uključeno.`,
      owner: 'Finansije',
    });
    add({
      key: 'tax',
      area: 'Finansije',
      title: 'PDV stope i šema avansa',
      status: 'MANUAL',
      detail:
        'Knjigovođa potvrđuje stope u cenovnicima, avansne i konačne račune, tretman kredita i povraćaja.',
      owner: 'Knjigovođa',
    });
    const fiscalFailed = await db.fiscalDocument.count({ where: { status: 'FAILED' } });
    add({
      key: 'fiscal-queue',
      area: 'Finansije',
      title: 'Red fiskalnih računa',
      status: fiscalFailed ? 'BLOCKER' : 'PASS',
      detail: fiscalFailed ? `${fiscalFailed} računa nije izdato.` : 'Nema neizdatih računa.',
      owner: 'Finansije',
    });

    const brand = await db.publicBrandSetting.findFirst();
    add({
      key: 'support-contact',
      area: 'Kupci',
      title: 'Kontakt podrške',
      status: brand?.supportEmail || brand?.supportPhone ? 'PASS' : 'WARN',
      detail:
        brand?.supportEmail ??
        brand?.supportPhone ??
        'Nije podešen (Sadržaj sajta → Kontakt i mreže).',
      owner: 'Operacije',
    });
    add({
      key: 'store-links',
      area: 'Kupci',
      title: 'Linkovi prodavnica aplikacija',
      status: brand?.appStoreUrl && brand.playStoreUrl ? 'PASS' : 'WARN',
      detail:
        brand?.appStoreUrl && brand.playStoreUrl
          ? 'Podešeni.'
          : 'Sajt prikazuje PWA poziv dok linkovi nisu provereni i upisani.',
      owner: 'Marketing',
    });
    add({
      key: 'pilot',
      area: 'Operacije',
      title: 'Pilot (15–30 kupaca) i runbook',
      status: 'MANUAL',
      detail:
        'docs/ops-runbooks/pilot-runbook.md — simulacija prolazi u testovima; stvarni pilot uz prisustvo operatera.',
      owner: 'Operacije',
    });

    return {
      environment: this.config.nodeEnv,
      blockers: items.filter((i) => i.status === 'BLOCKER').length,
      warnings: items.filter((i) => i.status === 'WARN').length,
      checkedAt: new Date().toISOString(),
      items,
    };
  }
}
