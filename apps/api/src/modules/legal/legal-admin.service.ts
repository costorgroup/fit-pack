import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { Prisma, type LegalDocumentVersion } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  AdminLegalVersionDto,
  CreateLegalDraftDto,
  LegalStatsDto,
  SaveLegalDraftDto,
} from './dto/legal.dto.js';
import { hashLegalContent, legalContentProblems, type TLegalType } from './legal-rules.js';
import { LEGAL_LOCALE, LegalService, toDocument } from './legal.service.js';

type TVersionWithPeople = LegalDocumentVersion & {
  createdBy: { email: string } | null;
  updatedBy: { email: string } | null;
  publishedBy: { email: string } | null;
};

const PEOPLE = {
  createdBy: { select: { email: true } },
  updatedBy: { select: { email: true } },
  publishedBy: { select: { email: true } },
} as const;

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const notDraft = () =>
  new AppException(
    'CONFLICT',
    HttpStatus.CONFLICT,
    'Objavljena verzija se ne menja. Napravite novu verziju (kopiju) i objavite nju.',
  );

/**
 * Admin › Pravno i privatnost › Pravni dokumenti (ADR 037). Drafts are free to edit; publishing
 * is one transaction under an advisory lock per type + scope: the previous version is superseded
 * and the new one becomes the only ACTIVE one (also enforced by a partial unique index).
 */
@Injectable()
export class LegalAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly legal: LegalService,
    private readonly audit: AuditService,
  ) {}

  private toDto = (v: TVersionWithPeople): AdminLegalVersionDto => ({
    ...toDocument(v),
    jurisdiction: v.jurisdiction,
    legalReviewer: v.legalReviewer,
    legalReviewedAt: v.legalReviewedAt?.toISOString() ?? null,
    provenance: v.provenance,
    copiedFromId: v.copiedFromId,
    createdBy: v.createdBy?.email ?? null,
    updatedBy: v.updatedBy?.email ?? null,
    publishedBy: v.publishedBy?.email ?? null,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  });

  async list(type?: string, status?: string): Promise<AdminLegalVersionDto[]> {
    const rows = await this.prisma.legalDocumentVersion.findMany({
      where: {
        ...this.legal.scope(type as TLegalType | undefined),
        ...(status ? { status: status as LegalDocumentVersion['status'] } : {}),
      },
      include: PEOPLE,
      orderBy: [{ type: 'asc' }, { createdAt: 'desc' }],
    });
    return rows.map(this.toDto);
  }

  async get(id: string) {
    const row = await this.prisma.legalDocumentVersion.findFirst({
      where: { id, ...this.legal.scope() },
      include: PEOPLE,
    });
    if (!row) throw notFound();
    return this.toDto(row);
  }

  private assertContent(content: string) {
    const problems = legalContentProblems(content);
    if (problems.length > 0) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, problems[0], {
        content: problems,
      });
    }
  }

  private async assertLabelFree(type: TLegalType, versionLabel: string, exceptId?: string) {
    const clash = await this.prisma.legalDocumentVersion.findFirst({
      where: {
        ...this.legal.scope(type),
        versionLabel,
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (clash) {
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Ova oznaka verzije već postoji.', {
        versionLabel: ['Oznaka mora biti jedinstvena za vrstu dokumenta.'],
      });
    }
  }

  async create(dto: CreateLegalDraftDto, actorId: string, req: Request) {
    this.assertContent(dto.content);
    await this.assertLabelFree(dto.type, dto.versionLabel);
    let provenance: string | null = null;
    if (dto.copyFromId) {
      const source = await this.prisma.legalDocumentVersion.findFirst({
        where: { id: dto.copyFromId, ...this.legal.scope() },
      });
      if (!source) throw notFound();
      provenance = `Kopija verzije ${source.versionLabel}`;
    }
    const row = await this.prisma.legalDocumentVersion.create({
      data: {
        type: dto.type,
        jurisdiction: this.legal.jurisdiction,
        locale: LEGAL_LOCALE,
        versionLabel: dto.versionLabel,
        title: dto.title.trim(),
        content: dto.content,
        changeSummary: dto.changeSummary?.trim() || null,
        requiresReview: dto.requiresReview,
        copiedFromId: dto.copyFromId ?? null,
        provenance,
        createdById: actorId,
        updatedById: actorId,
      },
      include: PEOPLE,
    });
    await this.audit.record({
      action: 'legal.draft_create',
      entityType: 'LegalDocumentVersion',
      entityId: row.id,
      actorUserId: actorId,
      after: { type: row.type, versionLabel: row.versionLabel, copiedFromId: row.copiedFromId },
      request: req,
    });
    return this.toDto(row);
  }

  async update(id: string, dto: SaveLegalDraftDto, actorId: string, req: Request) {
    const before = await this.prisma.legalDocumentVersion.findFirst({
      where: { id, ...this.legal.scope() },
    });
    if (!before) throw notFound();
    if (before.status !== 'DRAFT') throw notDraft();
    if (dto.type !== before.type) {
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Vrsta dokumenta se ne menja.');
    }
    this.assertContent(dto.content);
    await this.assertLabelFree(before.type as TLegalType, dto.versionLabel, id);
    const textChanged = before.content !== dto.content || before.title !== dto.title.trim();
    const row = await this.prisma.legalDocumentVersion.update({
      where: { id },
      data: {
        versionLabel: dto.versionLabel,
        title: dto.title.trim(),
        content: dto.content,
        changeSummary: dto.changeSummary?.trim() || null,
        requiresReview: dto.requiresReview,
        updatedById: actorId,
        // A changed text needs a fresh legal review.
        ...(textChanged ? { legalReviewer: null, legalReviewedAt: null } : {}),
      },
      include: PEOPLE,
    });
    await this.audit.record({
      action: 'legal.draft_update',
      entityType: 'LegalDocumentVersion',
      entityId: id,
      actorUserId: actorId,
      after: { versionLabel: row.versionLabel, textChanged, requiresReview: row.requiresReview },
      request: req,
    });
    return this.toDto(row);
  }

  async discard(id: string, actorId: string, req: Request) {
    const row = await this.prisma.legalDocumentVersion.findFirst({
      where: { id, ...this.legal.scope() },
    });
    if (!row) throw notFound();
    if (row.status !== 'DRAFT') throw notDraft();
    const updated = await this.prisma.legalDocumentVersion.update({
      where: { id },
      data: { status: 'DISCARDED', updatedById: actorId },
      include: PEOPLE,
    });
    await this.audit.record({
      action: 'legal.draft_discard',
      entityType: 'LegalDocumentVersion',
      entityId: id,
      actorUserId: actorId,
      request: req,
    });
    return this.toDto(updated);
  }

  async review(id: string, reviewer: string, actorId: string, req: Request) {
    const row = await this.prisma.legalDocumentVersion.findFirst({
      where: { id, ...this.legal.scope() },
    });
    if (!row) throw notFound();
    if (row.status !== 'DRAFT') {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Pravni pregled se upisuje pre objave.',
      );
    }
    const updated = await this.prisma.legalDocumentVersion.update({
      where: { id },
      data: { legalReviewer: reviewer.trim(), legalReviewedAt: new Date(), updatedById: actorId },
      include: PEOPLE,
    });
    await this.audit.record({
      action: 'legal.review',
      entityType: 'LegalDocumentVersion',
      entityId: id,
      actorUserId: actorId,
      after: { reviewer: reviewer.trim(), versionLabel: row.versionLabel },
      request: req,
    });
    return this.toDto(updated);
  }

  /** Makes a draft the version in force, atomically replacing the previous one. */
  async publish(
    id: string,
    expectedActiveId: string | null | undefined,
    actorId: string,
    req: Request,
  ) {
    const draft = await this.prisma.legalDocumentVersion.findFirst({
      where: { id, ...this.legal.scope() },
    });
    if (!draft) throw notFound();
    if (draft.status !== 'DRAFT') throw notDraft();
    this.assertContent(draft.content);
    const now = new Date();
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`legal:${draft.type}:${draft.jurisdiction}:${draft.locale}`}))`;
        const fresh = await tx.legalDocumentVersion.findUniqueOrThrow({ where: { id } });
        if (fresh.status !== 'DRAFT') throw notDraft();
        const active = await tx.legalDocumentVersion.findFirst({
          where: {
            type: draft.type,
            jurisdiction: draft.jurisdiction,
            locale: draft.locale,
            status: 'ACTIVE',
          },
        });
        if (expectedActiveId !== undefined && (active?.id ?? null) !== expectedActiveId) {
          throw new AppException(
            'VERSION_CONFLICT',
            HttpStatus.CONFLICT,
            'U međuvremenu je objavljena druga verzija. Osvežite stranicu i proverite ponovo.',
          );
        }
        if (active) {
          await tx.legalDocumentVersion.update({
            where: { id: active.id },
            data: { status: 'SUPERSEDED', supersededAt: now },
          });
        }
        await tx.legalDocumentVersion.update({
          where: { id },
          data: {
            status: 'ACTIVE',
            publishedAt: now,
            effectiveAt: now,
            publishedById: actorId,
            updatedById: actorId,
            contentHash: hashLegalContent(fresh.title, fresh.content),
          },
        });
        await this.audit.record(
          {
            action: 'legal.publish',
            entityType: 'LegalDocumentVersion',
            entityId: id,
            actorUserId: actorId,
            before: active ? { activeId: active.id, versionLabel: active.versionLabel } : null,
            after: {
              type: fresh.type,
              versionLabel: fresh.versionLabel,
              requiresReview: fresh.requiresReview,
              legalReviewer: fresh.legalReviewer,
            },
            request: req,
          },
          tx,
        );
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppException(
          'VERSION_CONFLICT',
          HttpStatus.CONFLICT,
          'U međuvremenu je objavljena druga verzija. Osvežite stranicu i proverite ponovo.',
        );
      }
      throw error;
    }
    this.legal.invalidate();
    return this.get(id);
  }

  /** Completion per version in force: aggregate counts only, never individual records. */
  async stats(): Promise<LegalStatsDto[]> {
    const requirements = await this.legal.requirements();
    const customers = await this.prisma.user.count({
      where: {
        status: 'ACTIVE',
        managedById: null,
        passwordHash: { not: null },
        roles: { some: { role: { code: 'CUSTOMER' } } },
      },
    });
    const out: LegalStatsDto[] = [];
    for (const r of requirements) {
      const rows = await this.prisma.userLegalAcceptance.findMany({
        where: { documentVersionId: { in: [...r.acceptableIds] }, action: r.action },
        distinct: ['userId'],
        select: { userId: true },
      });
      out.push({
        versionId: r.versionId,
        type: r.type,
        versionLabel: r.document.versionLabel,
        action: r.action,
        confirmed: rows.length,
        customers,
      });
    }
    return out;
  }
}
