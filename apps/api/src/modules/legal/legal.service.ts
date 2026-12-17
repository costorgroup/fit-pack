import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type ClientType,
  type LegalDocumentVersion,
  type Prisma,
} from '../../generated/prisma/client.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type {
  LegalAcceptanceItemDto,
  LegalDocumentDto,
  LegalDocumentSummaryDto,
  LegalStatusDto,
} from './dto/legal.dto.js';
import {
  LEGAL_TYPES,
  outstandingRequirements,
  REQUIRED_ACTIONS,
  requirementsFingerprint,
  type TLegalAction,
  type TLegalType,
  type TRequirement,
} from './legal-rules.js';

export const LEGAL_LOCALE = 'sr-Latn-RS';
/** Requirements are re-read at least this often (other API instances publish too). */
const CACHE_TTL_MS = 15_000;
const UP_TO_DATE_LIMIT = 20_000;

type TRequirementWithDoc = TRequirement & { document: LegalDocumentVersion };

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

export const toSummary = (v: LegalDocumentVersion): LegalDocumentSummaryDto => ({
  id: v.id,
  type: v.type,
  versionLabel: v.versionLabel,
  title: v.title,
  locale: v.locale,
  changeSummary: v.changeSummary,
  requiresReview: v.requiresReview,
  status: v.status,
  effectiveAt: v.effectiveAt?.toISOString() ?? null,
  publishedAt: v.publishedAt?.toISOString() ?? null,
  supersededAt: v.supersededAt?.toISOString() ?? null,
  pendingLegalReview: !v.legalReviewedAt,
  requiredAction: REQUIRED_ACTIONS[v.type as TLegalType] ?? 'NONE',
});

export const toDocument = (v: LegalDocumentVersion): LegalDocumentDto => ({
  ...toSummary(v),
  content: v.content,
  contentHash: v.contentHash,
});

/**
 * Legal documents for customers (ADR 037): what is in force, who still has to confirm it, and
 * the append-only records of acceptance (terms) and acknowledgment (privacy policy).
 */
@Injectable()
export class LegalService {
  private cache: { at: number; value: TRequirementWithDoc[] } | null = null;
  /** userId → requirement fingerprint the person was last seen to satisfy. */
  private readonly upToDate = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  get jurisdiction() {
    return this.config.legal.jurisdiction;
  }

  /** Scope filter for the configured jurisdiction and default locale. */
  scope(type?: TLegalType) {
    return {
      jurisdiction: this.jurisdiction,
      locale: LEGAL_LOCALE,
      ...(type ? { type } : {}),
    } satisfies Prisma.LegalDocumentVersionWhereInput;
  }

  /** Called after a publication so this instance enforces it at once. */
  invalidate() {
    this.cache = null;
    this.upToDate.clear();
  }

  /** Re-reads what is in force (cheap) before decisions that must not use a stale view. */
  private refresh() {
    this.cache = null;
  }

  /** Versions customers must have confirmed, with which earlier records still count. */
  async requirements(): Promise<TRequirementWithDoc[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) return this.cache.value;
    const value: TRequirementWithDoc[] = [];
    for (const [type, action] of Object.entries(REQUIRED_ACTIONS) as [TLegalType, TLegalAction][]) {
      const published = await this.prisma.legalDocumentVersion.findMany({
        where: { ...this.scope(type), status: { in: ['ACTIVE', 'SUPERSEDED'] } },
        orderBy: { publishedAt: 'desc' },
      });
      const active = published.find((v) => v.status === 'ACTIVE');
      if (!active) continue;
      // Records count back to (and including) the latest version that demanded a new review.
      const acceptableIds: string[] = [];
      for (const version of published) {
        acceptableIds.push(version.id);
        if (version.requiresReview) break;
      }
      value.push({ type, action, versionId: active.id, acceptableIds, document: active });
    }
    this.cache = { at: Date.now(), value };
    return value;
  }

  private async outstandingFor(userId: string) {
    const requirements = await this.requirements();
    if (requirements.length === 0) return { requirements, outstanding: [] };
    const records = await this.prisma.userLegalAcceptance.findMany({
      where: { userId, documentVersionId: { in: requirements.flatMap((r) => r.acceptableIds) } },
      select: { documentVersionId: true, action: true },
    });
    return {
      requirements,
      outstanding: outstandingRequirements(requirements, records) as TRequirementWithDoc[],
    };
  }

  private remember(userId: string, requirements: readonly TRequirement[]) {
    if (this.upToDate.size >= UP_TO_DATE_LIMIT) this.upToDate.clear();
    this.upToDate.set(userId, requirementsFingerprint(requirements));
  }

  /**
   * Guard check for every ordinary customer request. Only "is up to date" results are cached:
   * records are append-only, so a satisfied fingerprint stays satisfied.
   */
  async assertAccepted(userId: string): Promise<void> {
    const requirements = await this.requirements();
    if (requirements.length === 0) return;
    if (this.upToDate.get(userId) === requirementsFingerprint(requirements)) return;
    const { outstanding } = await this.outstandingFor(userId);
    if (outstanding.length > 0) {
      throw new AppException('LEGAL_ACCEPTANCE_REQUIRED', HttpStatus.FORBIDDEN);
    }
    this.remember(userId, requirements);
  }

  async status(userId: string): Promise<LegalStatusDto> {
    const { requirements, outstanding } = await this.outstandingFor(userId);
    if (outstanding.length === 0) this.remember(userId, requirements);
    return {
      allowed: outstanding.length === 0,
      outstanding: outstanding.map((r) => ({
        type: r.type,
        action: r.action,
        document: toDocument(r.document),
      })),
    };
  }

  /**
   * Records explicit confirmations of outstanding versions. Every item must name a version in
   * force with its required action; a version replaced meanwhile is refused as stale. Repeats
   * are idempotent (unique user + version + action).
   */
  async accept(
    userId: string,
    items: readonly LegalAcceptanceItemDto[],
    clientType: ClientType,
  ): Promise<LegalStatusDto> {
    this.refresh();
    const requirements = await this.requirements();
    const rows = await this.matchItems(requirements, items);
    await this.prisma.userLegalAcceptance.createMany({
      data: rows.map((row) => ({ ...row, userId, context: 'REVIEW', clientType })),
      skipDuplicates: true,
    });
    return this.status(userId);
  }

  /** Each item must be the version in force for its type, with the right action. */
  private async matchItems(
    requirements: readonly TRequirementWithDoc[],
    items: readonly LegalAcceptanceItemDto[],
  ) {
    const rows: {
      documentVersionId: string;
      action: TLegalAction;
      locale: string;
      contentHash: string;
    }[] = [];
    for (const item of items) {
      const requirement = requirements.find((r) => r.versionId === item.documentVersionId);
      if (!requirement) {
        const known = await this.prisma.legalDocumentVersion.findFirst({
          where: { id: item.documentVersionId, ...this.scope() },
          select: { status: true, type: true },
        });
        if (known && (known.status === 'SUPERSEDED' || known.status === 'ACTIVE')) {
          throw new AppException('LEGAL_VERSION_STALE', HttpStatus.CONFLICT);
        }
        throw new AppException(
          'VALIDATION_FAILED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          'Dokument ne postoji ili se ne potvrđuje.',
        );
      }
      if (requirement.action !== item.action) {
        throw new AppException(
          'VALIDATION_FAILED',
          HttpStatus.UNPROCESSABLE_ENTITY,
          requirement.action === 'ACCEPTED'
            ? 'Uslovi korišćenja se prihvataju.'
            : 'Za politiku privatnosti potvrđujete da ste upoznati sa njom.',
        );
      }
      rows.push({
        documentVersionId: requirement.versionId,
        action: requirement.action,
        locale: requirement.document.locale,
        contentHash: requirement.document.contentHash ?? '',
      });
    }
    return rows;
  }

  /**
   * Registration: the exact versions shown must be the ones in force and every required type
   * must be confirmed. In production an account cannot be opened without documents in force.
   */
  async registrationRecords(items: readonly LegalAcceptanceItemDto[] | undefined) {
    this.refresh();
    const requirements = await this.requirements();
    const missingTypes = Object.keys(REQUIRED_ACTIONS).filter(
      (type) => !requirements.some((r) => r.type === type),
    );
    if (missingTypes.length > 0 && this.config.isProduction) {
      throw new AppException('LEGAL_DOCUMENTS_UNAVAILABLE', HttpStatus.SERVICE_UNAVAILABLE);
    }
    if (requirements.length === 0) return [];
    const rows = await this.matchItems(requirements, items ?? []);
    const missing = requirements.filter(
      (r) => !rows.some((row) => row.documentVersionId === r.versionId),
    );
    if (missing.length > 0) {
      // The form showed an older set (or none): ask the person to review what is in force now.
      const fieldErrors = {
        legalAcceptances: ['Potvrdite uslove korišćenja i politiku privatnosti.'],
      };
      throw new AppException(
        items && items.length > 0 ? 'LEGAL_VERSION_STALE' : 'VALIDATION_FAILED',
        items && items.length > 0 ? HttpStatus.CONFLICT : HttpStatus.UNPROCESSABLE_ENTITY,
        undefined,
        fieldErrors,
      );
    }
    return rows;
  }

  /** Label of the version confirmed with `action` (kept on the user row for older reports). */
  async versionLabel(
    rows: Awaited<ReturnType<LegalService['registrationRecords']>>,
    action: TLegalAction,
  ): Promise<string> {
    const requirements = await this.requirements();
    const row = rows.find((r) => r.action === action);
    return (
      requirements.find((r) => r.versionId === row?.documentVersionId)?.document.versionLabel ?? ''
    );
  }

  async writeRegistrationRecords(
    tx: Prisma.TransactionClient,
    userId: string,
    rows: Awaited<ReturnType<LegalService['registrationRecords']>>,
    clientType: ClientType,
    context = 'REGISTRATION',
  ) {
    if (rows.length === 0) return;
    await tx.userLegalAcceptance.createMany({
      data: rows.map((row) => ({ ...row, userId, context, clientType })),
      skipDuplicates: true,
    });
  }

  // ── Public reads ────────────────────────────────────────────────────────────

  async activeDocuments(): Promise<LegalDocumentDto[]> {
    const rows = await this.prisma.legalDocumentVersion.findMany({
      where: { ...this.scope(), status: 'ACTIVE' },
    });
    return LEGAL_TYPES.flatMap((type) => rows.filter((r) => r.type === type)).map(toDocument);
  }

  async activeDocument(type: TLegalType): Promise<LegalDocumentDto> {
    const row = await this.prisma.legalDocumentVersion.findFirst({
      where: { ...this.scope(type), status: 'ACTIVE' },
    });
    if (!row) throw notFound();
    return toDocument(row);
  }

  async publishedVersions(type: TLegalType): Promise<LegalDocumentSummaryDto[]> {
    const rows = await this.prisma.legalDocumentVersion.findMany({
      where: { ...this.scope(type), status: { in: ['ACTIVE', 'SUPERSEDED'] } },
      orderBy: { publishedAt: 'desc' },
    });
    return rows.map(toSummary);
  }

  async publishedVersion(id: string): Promise<LegalDocumentDto> {
    const row = await this.prisma.legalDocumentVersion.findFirst({
      where: { id, ...this.scope(), status: { in: ['ACTIVE', 'SUPERSEDED'] } },
    });
    if (!row) throw notFound();
    return toDocument(row);
  }
}
