import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  CmsPageDto,
  FaqEntryDto,
  LegalReviewDto,
  PublicPageDto,
  SaveFaqDto,
  SavePageDto,
} from './content.dto.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);

/**
 * Website content (spec §15.7, §16.1, ADR 013): pages, legal texts and FAQ edited in admin,
 * versioned and published deliberately. A legal text shows "awaiting legal review" until a
 * named reviewer is recorded; editing it again clears the review.
 */
@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private toDto = (p: Prisma.CmsPageGetPayload<object>): CmsPageDto => ({
    id: p.id,
    slug: p.slug,
    kind: p.kind,
    title: p.title,
    summary: p.summary,
    body: p.body,
    status: p.status,
    version: p.version,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    legalReviewedAt: p.legalReviewedAt?.toISOString() ?? null,
    legalReviewer: p.legalReviewer,
    updatedAt: p.updatedAt.toISOString(),
  });

  async pages(): Promise<CmsPageDto[]> {
    return (
      await this.prisma.cmsPage.findMany({ orderBy: [{ kind: 'asc' }, { slug: 'asc' }] })
    ).map(this.toDto);
  }

  async page(id: string) {
    const p = await this.prisma.cmsPage.findUnique({ where: { id } });
    if (!p) throw notFound();
    return this.toDto(p);
  }

  async create(dto: SavePageDto, actorId: string, req: Request) {
    if (await this.prisma.cmsPage.findUnique({ where: { slug: dto.slug } })) {
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Stranica sa ovom adresom već postoji.',
      );
    }
    const p = await this.prisma.cmsPage.create({
      data: { ...dto, summary: dto.summary ?? null, updatedById: actorId },
    });
    await this.audit.record({
      action: 'cms.create',
      entityType: 'CmsPage',
      entityId: p.id,
      actorUserId: actorId,
      after: { slug: dto.slug },
      request: req,
    });
    return this.toDto(p);
  }

  async update(id: string, dto: SavePageDto, actorId: string, req: Request) {
    const before = await this.prisma.cmsPage.findUnique({ where: { id } });
    if (!before) throw notFound();
    const clash = await this.prisma.cmsPage.findUnique({ where: { slug: dto.slug } });
    if (clash && clash.id !== id)
      throw new AppException('CONFLICT', HttpStatus.CONFLICT, 'Adresa je zauzeta.');
    const changed = before.body !== dto.body || before.title !== dto.title;
    const p = await this.prisma.cmsPage.update({
      where: { id },
      data: {
        ...dto,
        summary: dto.summary ?? null,
        updatedById: actorId,
        version: changed ? { increment: 1 } : undefined,
        // A changed legal text needs a fresh review.
        ...(changed && before.kind === 'LEGAL'
          ? { legalReviewedAt: null, legalReviewer: null }
          : {}),
      },
    });
    await this.audit.record({
      action: 'cms.update',
      entityType: 'CmsPage',
      entityId: id,
      actorUserId: actorId,
      before: { version: before.version },
      after: { version: p.version },
      request: req,
    });
    return this.toDto(p);
  }

  async setPublished(id: string, published: boolean, actorId: string, req: Request) {
    const p = await this.prisma.cmsPage.findUnique({ where: { id } });
    if (!p) throw notFound();
    const row = await this.prisma.cmsPage.update({
      where: { id },
      data: published
        ? { status: 'PUBLISHED', publishedAt: new Date(), updatedById: actorId }
        : { status: 'DRAFT', updatedById: actorId },
    });
    await this.audit.record({
      action: published ? 'cms.publish' : 'cms.unpublish',
      entityType: 'CmsPage',
      entityId: id,
      actorUserId: actorId,
      request: req,
    });
    return this.toDto(row);
  }

  async legalReview(id: string, dto: LegalReviewDto, actorId: string, req: Request) {
    const p = await this.prisma.cmsPage.findUnique({ where: { id } });
    if (!p) throw notFound();
    if (p.kind !== 'LEGAL')
      throw new AppException(
        'CONFLICT',
        HttpStatus.CONFLICT,
        'Samo pravni tekstovi imaju pravni pregled.',
      );
    const row = await this.prisma.cmsPage.update({
      where: { id },
      data: { legalReviewedAt: new Date(), legalReviewer: dto.reviewer.trim() },
    });
    await this.audit.record({
      action: 'cms.legal_review',
      entityType: 'CmsPage',
      entityId: id,
      actorUserId: actorId,
      after: { reviewer: dto.reviewer, version: p.version },
      request: req,
    });
    return this.toDto(row);
  }

  async publicPage(slug: string): Promise<PublicPageDto> {
    const p = await this.prisma.cmsPage.findFirst({ where: { slug, status: 'PUBLISHED' } });
    if (!p) throw notFound();
    return {
      slug: p.slug,
      kind: p.kind,
      title: p.title,
      summary: p.summary,
      body: p.body,
      version: p.version,
      publishedAt: p.publishedAt!.toISOString(),
      pendingLegalReview: p.kind === 'LEGAL' && !p.legalReviewedAt,
    };
  }

  async publicList(kind: 'PAGE' | 'LEGAL' | 'BLOG') {
    const rows = await this.prisma.cmsPage.findMany({
      where: { kind, status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
    });
    return rows.map((p) => ({
      slug: p.slug,
      kind: p.kind,
      title: p.title,
      summary: p.summary,
      body: p.body,
      version: p.version,
      publishedAt: p.publishedAt!.toISOString(),
      pendingLegalReview: p.kind === 'LEGAL' && !p.legalReviewedAt,
    }));
  }

  // ── FAQ ─────────────────────────────────────────────────────────────────────

  private faqDto = (f: Prisma.FaqEntryGetPayload<object>): FaqEntryDto => ({
    id: f.id,
    category: f.category,
    question: f.question,
    answer: f.answer,
    sortOrder: f.sortOrder,
    isPublished: f.isPublished,
  });

  async faq(publishedOnly: boolean): Promise<FaqEntryDto[]> {
    const rows = await this.prisma.faqEntry.findMany({
      where: publishedOnly ? { isPublished: true } : {},
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(this.faqDto);
  }

  async saveFaq(id: string | null, dto: SaveFaqDto, actorId: string, req: Request) {
    const row = id
      ? await this.prisma.faqEntry
          .update({ where: { id }, data: { ...dto, updatedById: actorId } })
          .catch(() => {
            throw notFound();
          })
      : await this.prisma.faqEntry.create({ data: { ...dto, updatedById: actorId } });
    await this.audit.record({
      action: id ? 'faq.update' : 'faq.create',
      entityType: 'FaqEntry',
      entityId: row.id,
      actorUserId: actorId,
      request: req,
    });
    return this.faq(false);
  }

  async deleteFaq(id: string, actorId: string, req: Request) {
    await this.prisma.faqEntry.delete({ where: { id } }).catch(() => {
      throw notFound();
    });
    await this.audit.record({
      action: 'faq.delete',
      entityType: 'FaqEntry',
      entityId: id,
      actorUserId: actorId,
      request: req,
    });
    return this.faq(false);
  }
}
