import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { DEFAULT_BRAND_KEY } from '../theme-settings/theme-settings.service.js';
import type {
  CmsPageDto,
  ContactChannelsDto,
  FaqEntryDto,
  LegalReviewDto,
  PublicPageDto,
  SaveFaqDto,
  PublicTestimonialDto,
  SavePageDto,
  SaveTestimonialDto,
  TestimonialDto,
} from './content.dto.js';

const CHANNELS = [
  'supportPhone',
  'supportEmail',
  'viberPhone',
  'whatsappPhone',
  'instagramUrl',
  'facebookUrl',
  'tiktokUrl',
  'appStoreUrl',
  'playStoreUrl',
] as const satisfies readonly (keyof ContactChannelsDto)[];
const BRAND = { where: { key: DEFAULT_BRAND_KEY } };

/** An emptied English field falls back to the Serbian text. */
const orNull = (text: string | undefined) => text?.trim() || null;
const pageEnglish = (dto: SavePageDto) => ({
  titleEn: orNull(dto.titleEn),
  summaryEn: orNull(dto.summaryEn),
  bodyEn: orNull(dto.bodyEn),
});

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
    titleEn: p.titleEn,
    summaryEn: p.summaryEn,
    bodyEn: p.bodyEn,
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
      data: {
        ...dto,
        ...pageEnglish(dto),
        summary: dto.summary ?? null,
        updatedById: actorId,
      },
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
        ...pageEnglish(dto),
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

  private toPublic = (p: Prisma.CmsPageGetPayload<object>): PublicPageDto => ({
    slug: p.slug,
    kind: p.kind,
    title: p.title,
    summary: p.summary,
    body: p.body,
    version: p.version,
    publishedAt: p.publishedAt!.toISOString(),
    pendingLegalReview: p.kind === 'LEGAL' && !p.legalReviewedAt,
    titleEn: p.titleEn,
    summaryEn: p.summaryEn,
    bodyEn: p.bodyEn,
  });

  async publicPage(slug: string): Promise<PublicPageDto> {
    const p = await this.prisma.cmsPage.findFirst({ where: { slug, status: 'PUBLISHED' } });
    if (!p) throw notFound();
    return this.toPublic(p);
  }

  async publicList(kind: 'PAGE' | 'LEGAL' | 'BLOG') {
    const rows = await this.prisma.cmsPage.findMany({
      where: { kind, status: 'PUBLISHED' },
      orderBy: { publishedAt: 'desc' },
    });
    return rows.map(this.toPublic);
  }

  // ── FAQ ─────────────────────────────────────────────────────────────────────

  private faqDto = (f: Prisma.FaqEntryGetPayload<object>): FaqEntryDto => ({
    id: f.id,
    category: f.category,
    question: f.question,
    answer: f.answer,
    sortOrder: f.sortOrder,
    isPublished: f.isPublished,
    questionEn: f.questionEn,
    answerEn: f.answerEn,
  });

  async faq(publishedOnly: boolean): Promise<FaqEntryDto[]> {
    const rows = await this.prisma.faqEntry.findMany({
      where: publishedOnly ? { isPublished: true } : {},
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(this.faqDto);
  }

  async saveFaq(id: string | null, dto: SaveFaqDto, actorId: string, req: Request) {
    const data = {
      ...dto,
      questionEn: orNull(dto.questionEn),
      answerEn: orNull(dto.answerEn),
      updatedById: actorId,
    };
    const row = id
      ? await this.prisma.faqEntry.update({ where: { id }, data }).catch(() => {
          throw notFound();
        })
      : await this.prisma.faqEntry.create({ data });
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

  // ── Testimonials (ADR 044) ──────────────────────────────────────────────────

  private testimonialRows = (where: Prisma.TestimonialWhereInput) =>
    this.prisma.testimonial.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

  async testimonials(): Promise<TestimonialDto[]> {
    return (await this.testimonialRows({})).map((t) => ({
      id: t.id,
      authorName: t.authorName,
      detail: t.detail,
      quote: t.quote,
      quoteEn: t.quoteEn,
      consentConfirmed: t.consentConfirmed,
      sortOrder: t.sortOrder,
      isPublished: t.isPublished,
    }));
  }

  async publicTestimonials(): Promise<PublicTestimonialDto[]> {
    return (await this.testimonialRows({ isPublished: true })).map((t) => ({
      id: t.id,
      authorName: t.authorName,
      detail: t.detail,
      quote: t.quote,
      quoteEn: t.quoteEn,
    }));
  }

  async saveTestimonial(id: string | null, dto: SaveTestimonialDto, actorId: string, req: Request) {
    if (dto.isPublished && !dto.consentConfirmed) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        consentConfirmed: ['Utisak se objavljuje samo uz pristanak kupca.'],
      });
    }
    const data = {
      ...dto,
      detail: orNull(dto.detail),
      quoteEn: orNull(dto.quoteEn),
      updatedById: actorId,
    };
    const row = id
      ? await this.prisma.testimonial.update({ where: { id }, data }).catch(() => {
          throw notFound();
        })
      : await this.prisma.testimonial.create({ data });
    await this.audit.record({
      action: id ? 'testimonial.update' : 'testimonial.create',
      entityType: 'Testimonial',
      entityId: row.id,
      actorUserId: actorId,
      after: { isPublished: row.isPublished, consentConfirmed: row.consentConfirmed },
      request: req,
    });
    return this.testimonials();
  }

  async deleteTestimonial(id: string, actorId: string, req: Request) {
    await this.prisma.testimonial.delete({ where: { id } }).catch(() => {
      throw notFound();
    });
    await this.audit.record({
      action: 'testimonial.delete',
      entityType: 'Testimonial',
      entityId: id,
      actorUserId: actorId,
      request: req,
    });
    return this.testimonials();
  }

  // ── Contact channels (brand settings, ADR 045) ──────────────────────────────

  async contact(): Promise<ContactChannelsDto> {
    const brand = await this.prisma.publicBrandSetting.findUnique(BRAND);
    if (!brand) throw notFound();
    return Object.fromEntries(
      CHANNELS.map((key) => [key, brand[key] ?? '']),
    ) as unknown as ContactChannelsDto;
  }

  async saveContact(
    dto: ContactChannelsDto,
    actorId: string,
    req: Request,
  ): Promise<ContactChannelsDto> {
    const before = await this.contact();
    const brand = await this.prisma.publicBrandSetting.update({
      ...BRAND,
      data: {
        ...Object.fromEntries(CHANNELS.map((key) => [key, orNull(dto[key])])),
        version: { increment: 1 },
      },
    });
    const after = await this.contact();
    await this.audit.record({
      action: 'brand.contact.update',
      entityType: 'PublicBrandSetting',
      entityId: brand.id,
      actorUserId: actorId,
      before: { ...before },
      after: { ...after },
      request: req,
    });
    return after;
  }
}
