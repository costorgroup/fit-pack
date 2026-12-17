import {
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import {
  Prisma,
  type CookieConsentRevision,
  type CookieDefinition,
} from '../../generated/prisma/client.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  ConsentConfigDto,
  ConsentDraftDto,
  ConsentPreviewDto,
  ConsentReceiptDto,
  ConsentRevisionDetailDto,
  ConsentRevisionDto,
  ConsentStatsDto,
  CookieCategoryAdminDto,
  CookieDefinitionAdminDto,
  CookieDefinitionQueryDto,
  CreateCookieCategoryDto,
  PublishConsentDto,
  RecordConsentDto,
  SaveCookieCategoryDto,
  SaveCookieDefinitionDto,
} from './dto/cookie-consent.dto.js';
import {
  buildSnapshot,
  configurationFor,
  CONSENT_APPLICATIONS,
  diffSnapshots,
  KNOWN_INTEGRATION_KEYS,
  NECESSARY,
  nextCategoryVersions,
  type TCategoryVersions,
  type TConsentApplication,
  type TSnapshot,
  type TSnapshotDefinition,
  toSnapshotDefinition,
} from './snapshot.js';

const DAY_MS = 86_400_000;
/** Mirrors CONSENT_MAX_AGE_DAYS in @fitpack/contracts. */
const CONSENT_MAX_AGE_DAYS = 365;
const CACHE_TTL_MS = 15_000;

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const invalid = (message: string, field?: string) =>
  new AppException(
    'VALIDATION_FAILED',
    HttpStatus.UNPROCESSABLE_ENTITY,
    message,
    field ? { [field]: [message] } : undefined,
  );

type TDefinitionWithPeople = CookieDefinition & {
  category: { key: string };
  updatedBy?: { email: string } | null;
};

/**
 * Cookie consent (ADR 037). Admins edit categories and the registry freely; nothing reaches
 * browsers until a revision is published, which freezes an immutable snapshot. Browsers keep
 * their decision in a first-party cookie; each decision is also an append-only receipt here
 * (random consent id, no user, IP address or user agent).
 */
@Injectable()
export class CookieConsentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CookieConsentService.name);
  private latestCache: { at: number; value: CookieConsentRevision | null } | null = null;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  onModuleInit() {
    if (!this.config.jobsEnabled) return;
    this.timer = setInterval(
      () =>
        void this.pruneReceipts().catch((e: unknown) =>
          this.logger.error('Consent receipt retention failed', e instanceof Error ? e.stack : e),
        ),
      6 * 60 * 60_000,
    );
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Retention: receipts go once their decision expired longer ago than the configured days. */
  async pruneReceipts(now = new Date()) {
    const cutoff = new Date(now.getTime() - this.config.legal.consentReceiptRetentionDays * DAY_MS);
    const { count } = await this.prisma.cookieConsentReceipt.deleteMany({
      where: { expiresAt: { lt: cutoff } },
    });
    if (count > 0) this.logger.log(`Deleted ${count} expired cookie consent receipts.`);
    return count;
  }

  // ── Published configuration ────────────────────────────────────────────────

  private async latest(fresh = false): Promise<CookieConsentRevision | null> {
    if (!fresh && this.latestCache && Date.now() - this.latestCache.at < CACHE_TTL_MS) {
      return this.latestCache.value;
    }
    const value = await this.prisma.cookieConsentRevision.findFirst({
      orderBy: { number: 'desc' },
    });
    this.latestCache = { at: Date.now(), value };
    return value;
  }

  private configFrom(
    revision: Pick<CookieConsentRevision, 'id' | 'number' | 'publishedAt'>,
    snapshot: TSnapshot,
    versions: TCategoryVersions,
    app: TConsentApplication,
  ): ConsentConfigDto {
    return {
      revisionId: revision.id,
      revisionNumber: revision.number,
      publishedAt: revision.publishedAt.toISOString(),
      categories: configurationFor(snapshot, versions, app).map((c) => ({
        ...c,
        definitions: c.definitions.map(publicDefinition),
      })),
    };
  }

  /** What one application shows. 404 until a first revision is published. */
  async configuration(app: TConsentApplication): Promise<ConsentConfigDto> {
    const revision = await this.latest();
    if (!revision) throw notFound();
    return this.configFrom(
      revision,
      revision.snapshot as unknown as TSnapshot,
      revision.categoryVersions as unknown as TCategoryVersions,
      app,
    );
  }

  /**
   * Records an explicit decision on the current revision. Every optional category offered to
   * the application must be answered; unknown keys and an outdated revision are refused; the
   * necessary category cannot be refused (it is not part of the choice).
   */
  async record(dto: RecordConsentDto): Promise<ConsentReceiptDto> {
    const revision = await this.latest(true);
    if (!revision) throw notFound();
    if (revision.id !== dto.revisionId) {
      throw new AppException('CONSENT_REVISION_STALE', HttpStatus.CONFLICT);
    }
    const config = this.configFrom(
      revision,
      revision.snapshot as unknown as TSnapshot,
      revision.categoryVersions as unknown as TCategoryVersions,
      dto.app,
    );
    const optional = config.categories.filter((c) => !c.required);
    for (const [key, value] of Object.entries(dto.choices)) {
      if (key === NECESSARY) {
        if (value !== true) throw invalid('Neophodni kolačići se ne mogu isključiti.', 'choices');
        continue;
      }
      if (!optional.some((c) => c.key === key)) {
        throw invalid(`Nepoznata kategorija: ${key.slice(0, 40)}.`, 'choices');
      }
      if (typeof value !== 'boolean') throw invalid('Izbor mora biti da ili ne.', 'choices');
    }
    const missing = optional.filter((c) => typeof dto.choices[c.key] !== 'boolean');
    if (missing.length > 0) {
      throw invalid(`Nedostaje izbor za: ${missing.map((c) => c.key).join(', ')}.`, 'choices');
    }
    const granted = optional.filter((c) => dto.choices[c.key]);
    if (dto.decision === 'ACCEPT_ALL' && granted.length !== optional.length) {
      throw invalid('„Prihvati sve” mora uključiti sve kategorije.', 'decision');
    }
    if (dto.decision === 'NECESSARY_ONLY' && granted.length > 0) {
      throw invalid('„Samo neophodni” ne uključuje dodatne kategorije.', 'decision');
    }
    const recordedAt = new Date();
    const expiresAt = new Date(recordedAt.getTime() + CONSENT_MAX_AGE_DAYS * DAY_MS);
    const consentId = dto.consentId ?? randomUUID();
    const choices = Object.fromEntries(
      optional.map((c) => [c.key, { granted: dto.choices[c.key] === true, version: c.version }]),
    );
    const receipt = await this.prisma.cookieConsentReceipt.create({
      data: {
        consentId,
        revisionId: revision.id,
        application: dto.app,
        decision: dto.decision,
        choices,
        recordedAt,
        expiresAt,
      },
    });
    return {
      consentId,
      receiptId: receipt.id,
      revisionId: revision.id,
      revisionNumber: revision.number,
      decision: receipt.decision,
      choices: Object.fromEntries(optional.map((c) => [c.key, dto.choices[c.key] === true])),
      versions: Object.fromEntries(optional.map((c) => [c.key, c.version])),
      recordedAt: recordedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
  }

  /** The latest decision recorded for a browser's consent id (no other data is exposed). */
  async current(consentId: string, app: TConsentApplication): Promise<ConsentReceiptDto> {
    const receipt = await this.prisma.cookieConsentReceipt.findFirst({
      where: { consentId, application: app },
      orderBy: { recordedAt: 'desc' },
      include: { revision: { select: { number: true } } },
    });
    if (!receipt) throw notFound();
    const choices = receipt.choices as Record<string, { granted: boolean; version: number }>;
    return {
      consentId,
      receiptId: receipt.id,
      revisionId: receipt.revisionId,
      revisionNumber: receipt.revision.number,
      decision: receipt.decision,
      choices: Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, v.granted])),
      versions: Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, v.version])),
      recordedAt: receipt.recordedAt.toISOString(),
      expiresAt: receipt.expiresAt.toISOString(),
    };
  }

  // ── Admin: categories ──────────────────────────────────────────────────────

  async categories(): Promise<CookieCategoryAdminDto[]> {
    const [rows, revision] = await Promise.all([
      this.prisma.cookieCategory.findMany({
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        include: { definitions: { where: { archivedAt: null }, select: { integrationKey: true } } },
      }),
      this.latest(true),
    ]);
    const versions = (revision?.categoryVersions ?? {}) as TCategoryVersions;
    return rows.map((c) => ({
      id: c.id,
      key: c.key,
      label: c.label,
      description: c.description,
      required: c.required,
      sortOrder: c.sortOrder,
      status: c.status,
      activeEntries: c.definitions.length,
      integrationKeys: [
        ...new Set(c.definitions.map((d) => d.integrationKey).filter((k): k is string => !!k)),
      ],
      publishedVersion: versions[c.key] ?? 0,
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async createCategory(dto: CreateCookieCategoryDto, actorId: string, req: Request) {
    if (dto.key === NECESSARY) throw invalid('Ključ „necessary” je rezervisan.', 'key');
    if (await this.prisma.cookieCategory.findUnique({ where: { key: dto.key } })) {
      // Keys are never reused, not even after archiving: receipts and code refer to them.
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Ključ već postoji (i arhivirani ključevi ostaju zauzeti).',
        {
          key: ['Izaberite drugi ključ.'],
        },
      );
    }
    const row = await this.prisma.cookieCategory.create({
      data: {
        key: dto.key,
        label: dto.label,
        description: dto.description,
        sortOrder: dto.sortOrder,
        required: false,
        updatedById: actorId,
      },
    });
    await this.audit.record({
      action: 'cookie_category.create',
      entityType: 'CookieCategory',
      entityId: row.id,
      actorUserId: actorId,
      after: { key: row.key, label: row.label },
      request: req,
    });
    return this.categories();
  }

  async updateCategory(id: string, dto: SaveCookieCategoryDto, actorId: string, req: Request) {
    const before = await this.prisma.cookieCategory.findUnique({ where: { id } });
    if (!before) throw notFound();
    await this.prisma.cookieCategory.update({
      where: { id },
      data: {
        label: dto.label,
        description: dto.description,
        sortOrder: dto.sortOrder,
        updatedById: actorId,
      },
    });
    await this.audit.record({
      action: 'cookie_category.update',
      entityType: 'CookieCategory',
      entityId: id,
      actorUserId: actorId,
      before: { label: before.label, sortOrder: before.sortOrder },
      after: { label: dto.label, sortOrder: dto.sortOrder },
      request: req,
    });
    return this.categories();
  }

  async setCategoryArchived(id: string, archived: boolean, actorId: string, req: Request) {
    const row = await this.prisma.cookieCategory.findUnique({
      where: { id },
      include: { _count: { select: { definitions: { where: { archivedAt: null } } } } },
    });
    if (!row) throw notFound();
    if (row.required) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Neophodna kategorija se ne arhivira.',
      );
    }
    if (archived && row._count.definitions > 0) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        `Kategorija ima ${row._count.definitions} aktivnih unosa u registru. Premestite ih ili arhivirajte prvo.`,
      );
    }
    await this.prisma.cookieCategory.update({
      where: { id },
      data: { status: archived ? 'ARCHIVED' : 'ACTIVE', updatedById: actorId },
    });
    await this.audit.record({
      action: archived ? 'cookie_category.archive' : 'cookie_category.restore',
      entityType: 'CookieCategory',
      entityId: id,
      actorUserId: actorId,
      after: { key: row.key },
      request: req,
    });
    return this.categories();
  }

  async reorderCategories(ids: string[], actorId: string, req: Request) {
    const rows = await this.prisma.cookieCategory.findMany({ select: { id: true } });
    if (rows.length !== ids.length || rows.some((r) => !ids.includes(r.id))) {
      throw invalid('Pošaljite redosled svih kategorija.', 'ids');
    }
    await this.prisma.$transaction(
      ids.map((id, index) =>
        this.prisma.cookieCategory.update({
          where: { id },
          data: { sortOrder: (index + 1) * 10, updatedById: actorId },
        }),
      ),
    );
    await this.audit.record({
      action: 'cookie_category.reorder',
      entityType: 'CookieCategory',
      actorUserId: actorId,
      after: { ids },
      request: req,
    });
    return this.categories();
  }

  // ── Admin: registry ────────────────────────────────────────────────────────

  private async publishedSnapshot(): Promise<TSnapshot | null> {
    const revision = await this.latest(true);
    return revision ? (revision.snapshot as unknown as TSnapshot) : null;
  }

  private definitionDto(
    d: TDefinitionWithPeople,
    published: Map<string, TSnapshotDefinition & { categoryKey: string }>,
  ): CookieDefinitionAdminDto {
    const inSnapshot = published.get(d.id);
    const frozen = toSnapshotDefinition(d);
    const same =
      !!inSnapshot &&
      inSnapshot.categoryKey === d.category.key &&
      sameDefinition(frozen, inSnapshot);
    const publishState = d.archivedAt
      ? inSnapshot
        ? 'ARCHIVED_UNPUBLISHED'
        : 'ARCHIVED'
      : !inSnapshot
        ? 'NEW'
        : same
          ? 'PUBLISHED'
          : 'CHANGED';
    return {
      ...publicDefinition(frozen),
      integrationKey: frozen.integrationKey,
      path: frozen.path,
      categoryId: d.categoryId,
      categoryKey: d.category.key,
      publishState,
      archivedAt: d.archivedAt?.toISOString() ?? null,
      updatedBy: d.updatedBy?.email ?? null,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    };
  }

  private async publishedIndex() {
    const snapshot = await this.publishedSnapshot();
    return new Map(
      (snapshot?.categories ?? []).flatMap((c) =>
        c.definitions.map((d) => [d.id, { ...d, categoryKey: c.key }] as const),
      ),
    );
  }

  async definitions(query: CookieDefinitionQueryDto): Promise<CookieDefinitionAdminDto[]> {
    const q = query.q?.trim();
    const rows = await this.prisma.cookieDefinition.findMany({
      where: {
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.application ? { applications: { has: query.application } } : {}),
        ...(query.state === 'archived'
          ? { archivedAt: { not: null } }
          : query.state === 'all'
            ? {}
            : { archivedAt: null }),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { label: { contains: q, mode: 'insensitive' } },
                { provider: { contains: q, mode: 'insensitive' } },
                { purpose: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { category: { select: { key: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
    const people = await this.prisma.user.findMany({
      where: {
        id: { in: [...new Set(rows.map((r) => r.updatedById).filter((x): x is string => !!x))] },
      },
      select: { id: true, email: true },
    });
    const index = await this.publishedIndex();
    return rows.map((r) =>
      this.definitionDto(
        { ...r, updatedBy: people.find((p) => p.id === r.updatedById) ?? null },
        index,
      ),
    );
  }

  private async validateDefinition(dto: SaveCookieDefinitionDto, exceptId?: string) {
    const category = await this.prisma.cookieCategory.findUnique({ where: { id: dto.categoryId } });
    if (!category) throw invalid('Kategorija ne postoji.', 'categoryId');
    if (category.status !== 'ACTIVE') throw invalid('Kategorija je arhivirana.', 'categoryId');
    const timed = dto.durationUnit !== 'SESSION' && dto.durationUnit !== 'PERSISTENT';
    if (timed && !dto.durationValue) throw invalid('Unesite trajanje.', 'durationValue');
    if (!timed && dto.durationValue) throw invalid('Ovo trajanje nema broj.', 'durationValue');
    if (dto.integrationKey && !KNOWN_INTEGRATION_KEYS.includes(dto.integrationKey)) {
      // Unknown keys could never be enforced: refuse instead of pretending.
      throw invalid('Ta integracija ne postoji u kodu aplikacije.', 'integrationKey');
    }
    if (
      dto.applications.includes('MOBILE') &&
      dto.technology === 'HTTP_COOKIE' &&
      dto.applications.length === 1
    ) {
      throw invalid(
        'Mobilna aplikacija ne koristi kolačiće pregledača; izaberite memoriju uređaja ili SDK.',
        'technology',
      );
    }
    const clash = await this.prisma.cookieDefinition.findFirst({
      where: {
        name: { equals: dto.name, mode: 'insensitive' },
        technology: dto.technology,
        archivedAt: null,
        applications: { hasSome: dto.applications },
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (clash) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Unos sa istim nazivom i tehnologijom već postoji za izabrane aplikacije.',
        {
          name: ['Već postoji.'],
        },
      );
    }
  }

  private definitionData(dto: SaveCookieDefinitionDto) {
    return {
      categoryId: dto.categoryId,
      name: dto.name,
      label: dto.label,
      provider: dto.provider,
      party: dto.party,
      technology: dto.technology,
      purpose: dto.purpose,
      integrationKey: dto.integrationKey ?? null,
      privacyPolicyUrl: dto.privacyPolicyUrl ?? null,
      domain: dto.domain ?? null,
      path: dto.path ?? null,
      durationUnit: dto.durationUnit,
      durationValue:
        dto.durationUnit === 'SESSION' || dto.durationUnit === 'PERSISTENT'
          ? null
          : (dto.durationValue ?? null),
      applications: [...dto.applications].sort(),
    };
  }

  private async oneDefinition(id: string) {
    const row = await this.prisma.cookieDefinition.findUnique({
      where: { id },
      include: { category: { select: { key: true } } },
    });
    if (!row) throw notFound();
    const by = row.updatedById
      ? await this.prisma.user.findUnique({
          where: { id: row.updatedById },
          select: { email: true },
        })
      : null;
    return this.definitionDto({ ...row, updatedBy: by }, await this.publishedIndex());
  }

  async createDefinition(dto: SaveCookieDefinitionDto, actorId: string, req: Request) {
    await this.validateDefinition(dto);
    const row = await this.prisma.cookieDefinition.create({
      data: { ...this.definitionData(dto), createdById: actorId, updatedById: actorId },
    });
    await this.audit.record({
      action: 'cookie_definition.create',
      entityType: 'CookieDefinition',
      entityId: row.id,
      actorUserId: actorId,
      after: { name: row.name, categoryId: row.categoryId },
      request: req,
    });
    return this.oneDefinition(row.id);
  }

  async updateDefinition(id: string, dto: SaveCookieDefinitionDto, actorId: string, req: Request) {
    const before = await this.prisma.cookieDefinition.findUnique({ where: { id } });
    if (!before) throw notFound();
    if (before.archivedAt)
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Arhiviran unos se ne menja; vratite ga prvo.',
      );
    await this.validateDefinition(dto, id);
    await this.prisma.cookieDefinition.update({
      where: { id },
      data: { ...this.definitionData(dto), updatedById: actorId },
    });
    await this.audit.record({
      action: 'cookie_definition.update',
      entityType: 'CookieDefinition',
      entityId: id,
      actorUserId: actorId,
      before: { name: before.name, categoryId: before.categoryId },
      after: { name: dto.name, categoryId: dto.categoryId },
      request: req,
    });
    return this.oneDefinition(id);
  }

  async setDefinitionArchived(id: string, archived: boolean, actorId: string, req: Request) {
    const row = await this.prisma.cookieDefinition.findUnique({ where: { id } });
    if (!row) throw notFound();
    if (!archived) {
      const category = await this.prisma.cookieCategory.findUnique({
        where: { id: row.categoryId },
      });
      if (category?.status !== 'ACTIVE') {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Kategorija je arhivirana; vratite je prvo.',
        );
      }
    }
    await this.prisma.cookieDefinition.update({
      where: { id },
      data: { archivedAt: archived ? new Date() : null, updatedById: actorId },
    });
    await this.audit.record({
      action: archived ? 'cookie_definition.archive' : 'cookie_definition.restore',
      entityType: 'CookieDefinition',
      entityId: id,
      actorUserId: actorId,
      after: { name: row.name },
      request: req,
    });
    return this.oneDefinition(id);
  }

  // ── Admin: preview, publish, history ───────────────────────────────────────

  private async workingSnapshot(db: Prisma.TransactionClient | PrismaService = this.prisma) {
    const [categories, definitions] = await Promise.all([
      db.cookieCategory.findMany(),
      db.cookieDefinition.findMany({ where: { archivedAt: null } }),
    ]);
    return buildSnapshot(categories, definitions);
  }

  private previews(
    revision: Pick<CookieConsentRevision, 'id' | 'number' | 'publishedAt'>,
    snapshot: TSnapshot,
    versions: TCategoryVersions,
  ): ConsentPreviewDto {
    return Object.fromEntries(
      CONSENT_APPLICATIONS.map((app) => [app, this.configFrom(revision, snapshot, versions, app)]),
    ) as unknown as ConsentPreviewDto;
  }

  async draft(): Promise<ConsentDraftDto> {
    const [latest, snapshot] = await Promise.all([this.latest(true), this.workingSnapshot()]);
    const previous = latest ? (latest.snapshot as unknown as TSnapshot) : null;
    const changes = diffSnapshots(previous, snapshot);
    const requiredMaterialKeys = [
      ...new Set(changes.filter((c) => c.material).map((c) => c.categoryKey)),
    ];
    const versions = nextCategoryVersions(
      (latest?.categoryVersions ?? {}) as TCategoryVersions,
      snapshot,
      requiredMaterialKeys,
    );
    const optionalKeys = snapshot.categories
      .filter((c) => !c.required && previous?.categories.some((p) => p.key === c.key))
      .map((c) => c.key);
    return {
      publishedNumber: latest?.number ?? null,
      publishedAt: latest?.publishedAt.toISOString() ?? null,
      changes,
      requiredMaterialKeys,
      optionalKeys,
      preview: this.previews(
        {
          id: '00000000-0000-4000-8000-000000000000',
          number: (latest?.number ?? 0) + 1,
          publishedAt: new Date(),
        },
        snapshot,
        versions,
      ),
      knownIntegrationKeys: [...KNOWN_INTEGRATION_KEYS],
    };
  }

  async publish(dto: PublishConsentDto, actorId: string, req: Request) {
    if (!dto.confirm) throw invalid('Potvrdite objavu.', 'confirm');
    const revision = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cookie-consent:publish'))`;
      const latest = await tx.cookieConsentRevision.findFirst({ orderBy: { number: 'desc' } });
      if (dto.expectedNumber !== undefined && (latest?.number ?? null) !== dto.expectedNumber) {
        throw new AppException(
          'VERSION_CONFLICT',
          HttpStatus.CONFLICT,
          'U međuvremenu je objavljena druga revizija. Osvežite pregled i proverite ponovo.',
        );
      }
      const snapshot = await this.workingSnapshot(tx);
      const previous = latest ? (latest.snapshot as unknown as TSnapshot) : null;
      const changes = diffSnapshots(previous, snapshot);
      if (latest && changes.length === 0) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Nema izmena u odnosu na objavljenu reviziju.',
        );
      }
      const optional = snapshot.categories.filter((c) => !c.required).map((c) => c.key);
      const unknown = dto.materialKeys.filter((k) => !optional.includes(k));
      if (unknown.length > 0)
        throw invalid(`Nepoznata dodatna kategorija: ${unknown.join(', ')}.`, 'materialKeys');
      const materialKeys = [
        ...new Set([
          ...changes.filter((c) => c.material).map((c) => c.categoryKey),
          // Only categories already published can be "asked again"; new ones start at 1.
          ...dto.materialKeys.filter((k) => previous?.categories.some((p) => p.key === k)),
        ]),
      ];
      const categoryVersions = nextCategoryVersions(
        (latest?.categoryVersions ?? {}) as TCategoryVersions,
        snapshot,
        materialKeys,
      );
      const created = await tx.cookieConsentRevision.create({
        data: {
          number: (latest?.number ?? 0) + 1,
          snapshot: snapshot as unknown as Prisma.InputJsonValue,
          categoryVersions,
          materialKeys,
          changeSummary: dto.changeSummary,
          publishedById: actorId,
        },
      });
      await this.audit.record(
        {
          action: 'cookie_consent.publish',
          entityType: 'CookieConsentRevision',
          entityId: created.id,
          actorUserId: actorId,
          after: { number: created.number, materialKeys, changes: changes.length },
          request: req,
        },
        tx,
      );
      return created;
    });
    this.latestCache = null;
    return this.revision(revision.id);
  }

  async revisions(): Promise<ConsentRevisionDto[]> {
    const rows = await this.prisma.cookieConsentRevision.findMany({
      orderBy: { number: 'desc' },
      include: { publishedBy: { select: { email: true } }, _count: { select: { receipts: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      number: r.number,
      changeSummary: r.changeSummary,
      materialKeys: r.materialKeys,
      categoryVersions: r.categoryVersions as TCategoryVersions,
      publishedAt: r.publishedAt.toISOString(),
      publishedBy: r.publishedBy.email,
      receipts: r._count.receipts,
    }));
  }

  async revision(id: string): Promise<ConsentRevisionDetailDto> {
    const r = await this.prisma.cookieConsentRevision.findUnique({
      where: { id },
      include: { publishedBy: { select: { email: true } }, _count: { select: { receipts: true } } },
    });
    if (!r) throw notFound();
    const versions = r.categoryVersions as TCategoryVersions;
    return {
      id: r.id,
      number: r.number,
      changeSummary: r.changeSummary,
      materialKeys: r.materialKeys,
      categoryVersions: versions,
      publishedAt: r.publishedAt.toISOString(),
      publishedBy: r.publishedBy.email,
      receipts: r._count.receipts,
      preview: this.previews(r, r.snapshot as unknown as TSnapshot, versions),
    };
  }

  /** Decisions on the current revision: counts only, never individual receipts. */
  async stats(): Promise<ConsentStatsDto> {
    const latest = await this.latest(true);
    if (!latest)
      return { revisionNumber: null, acceptAll: 0, necessaryOnly: 0, custom: 0, withdraw: 0 };
    const groups = await this.prisma.cookieConsentReceipt.groupBy({
      by: ['decision'],
      where: { revisionId: latest.id },
      _count: { _all: true },
    });
    const n = (d: string) => groups.find((g) => g.decision === d)?._count._all ?? 0;
    return {
      revisionNumber: latest.number,
      acceptAll: n('ACCEPT_ALL'),
      necessaryOnly: n('NECESSARY_ONLY'),
      custom: n('CUSTOM'),
      withdraw: n('WITHDRAW'),
    };
  }
}

/**
 * Field-by-field equality of two frozen entries. (Stored snapshots are jsonb, which does not
 * keep key order, so serialized strings cannot be compared.)
 */
const sameDefinition = (a: TSnapshotDefinition, b: TSnapshotDefinition) =>
  (Object.keys(a) as (keyof TSnapshotDefinition)[]).every((key) =>
    key === 'applications'
      ? [...a.applications].sort().join() === [...b.applications].sort().join()
      : (a[key] ?? null) === (b[key] ?? null),
  );

/** Public fields of a registry entry (no integration key, path or author). */
const publicDefinition = (d: TSnapshotDefinition) => ({
  id: d.id,
  name: d.name,
  label: d.label,
  provider: d.provider,
  party: d.party,
  technology: d.technology,
  purpose: d.purpose,
  privacyPolicyUrl: d.privacyPolicyUrl,
  domain: d.domain,
  durationUnit: d.durationUnit,
  durationValue: d.durationValue,
  applications: [...d.applications].sort(),
});
