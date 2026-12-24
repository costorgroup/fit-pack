import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, Public, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import {
  CmsPageDto,
  ContactChannelsDto,
  FaqEntryDto,
  LegalReviewDto,
  PublicPageDto,
  PublicTestimonialDto,
  SaveFaqDto,
  SavePageDto,
  SaveTestimonialDto,
  TestimonialDto,
} from './content.dto.js';
import { ContentService } from './content.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-content')
@Controller('admin/content')
@RequirePermissions('content.write')
export class AdminContentController {
  constructor(private readonly content: ContentService) {}

  @Get('pages')
  @ApiOperation({ operationId: 'listCmsPages' })
  @ApiOkResponse({ type: [CmsPageDto] })
  pages() {
    return this.content.pages();
  }

  @Get('pages/:id')
  @ApiOperation({ operationId: 'getCmsPage' })
  @ApiOkResponse({ type: CmsPageDto })
  page(@Param('id', uuid) id: string) {
    return this.content.page(id);
  }

  @Post('pages')
  @ApiOperation({ operationId: 'createCmsPage' })
  @ApiOkResponse({ type: CmsPageDto })
  create(@Body() dto: SavePageDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.content.create(dto, p.userId, req);
  }

  @Put('pages/:id')
  @ApiOperation({ operationId: 'updateCmsPage' })
  @ApiOkResponse({ type: CmsPageDto })
  update(
    @Param('id', uuid) id: string,
    @Body() dto: SavePageDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.update(id, dto, p.userId, req);
  }

  @Post('pages/:id/publish')
  @ApiOperation({ operationId: 'publishCmsPage' })
  @ApiOkResponse({ type: CmsPageDto })
  publish(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.setPublished(id, true, p.userId, req);
  }

  @Post('pages/:id/unpublish')
  @ApiOperation({ operationId: 'unpublishCmsPage' })
  @ApiOkResponse({ type: CmsPageDto })
  unpublish(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.setPublished(id, false, p.userId, req);
  }

  @Post('pages/:id/legal-review')
  @ApiOperation({ operationId: 'recordLegalReview' })
  @ApiOkResponse({ type: CmsPageDto })
  review(
    @Param('id', uuid) id: string,
    @Body() dto: LegalReviewDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.legalReview(id, dto, p.userId, req);
  }

  @Get('faq')
  @ApiOperation({ operationId: 'listFaqAdmin' })
  @ApiOkResponse({ type: [FaqEntryDto] })
  faq() {
    return this.content.faq(false);
  }

  @Post('faq')
  @ApiOperation({ operationId: 'createFaq' })
  @ApiOkResponse({ type: [FaqEntryDto] })
  createFaq(@Body() dto: SaveFaqDto, @CurrentPrincipal() p: TAuthPrincipal, @Req() req: Request) {
    return this.content.saveFaq(null, dto, p.userId, req);
  }

  @Put('faq/:id')
  @ApiOperation({ operationId: 'updateFaq' })
  @ApiOkResponse({ type: [FaqEntryDto] })
  updateFaq(
    @Param('id', uuid) id: string,
    @Body() dto: SaveFaqDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.saveFaq(id, dto, p.userId, req);
  }

  @Delete('faq/:id')
  @ApiOperation({ operationId: 'deleteFaq' })
  @ApiOkResponse({ type: [FaqEntryDto] })
  deleteFaq(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.deleteFaq(id, p.userId, req);
  }

  @Get('testimonials')
  @ApiOperation({ operationId: 'listTestimonialsAdmin' })
  @ApiOkResponse({ type: [TestimonialDto] })
  testimonials() {
    return this.content.testimonials();
  }

  @Post('testimonials')
  @ApiOperation({ operationId: 'createTestimonial' })
  @ApiOkResponse({ type: [TestimonialDto] })
  createTestimonial(
    @Body() dto: SaveTestimonialDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.saveTestimonial(null, dto, p.userId, req);
  }

  @Put('testimonials/:id')
  @ApiOperation({ operationId: 'updateTestimonial' })
  @ApiOkResponse({ type: [TestimonialDto] })
  updateTestimonial(
    @Param('id', uuid) id: string,
    @Body() dto: SaveTestimonialDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.saveTestimonial(id, dto, p.userId, req);
  }

  @Delete('testimonials/:id')
  @ApiOperation({ operationId: 'deleteTestimonial' })
  @ApiOkResponse({ type: [TestimonialDto] })
  deleteTestimonial(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.deleteTestimonial(id, p.userId, req);
  }

  @Get('contact')
  @ApiOperation({ operationId: 'getContactChannels' })
  @ApiOkResponse({ type: ContactChannelsDto })
  contact() {
    return this.content.contact();
  }

  @Put('contact')
  @ApiOperation({ operationId: 'updateContactChannels' })
  @ApiOkResponse({ type: ContactChannelsDto })
  updateContact(
    @Body() dto: ContactChannelsDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.content.saveContact(dto, p.userId, req);
  }
}

@ApiTags('public')
@Controller('public')
@Public()
export class PublicContentController {
  constructor(private readonly content: ContentService) {}

  @Get('pages/:slug')
  @ApiOperation({ operationId: 'getPublicPage' })
  @ApiOkResponse({ type: PublicPageDto })
  page(@Param('slug') slug: string) {
    return this.content.publicPage(slug);
  }

  @Get('pages')
  @ApiOperation({ operationId: 'listPublicPages' })
  @ApiQuery({ name: 'kind', required: true, enum: ['PAGE', 'LEGAL', 'BLOG'] })
  @ApiOkResponse({ type: [PublicPageDto] })
  list(@Query('kind') kind?: string) {
    return this.content.publicList(kind === 'LEGAL' || kind === 'BLOG' ? kind : 'PAGE');
  }

  @Get('faq')
  @ApiOperation({ operationId: 'getPublicFaq' })
  @ApiOkResponse({ type: [FaqEntryDto] })
  faq() {
    return this.content.faq(true);
  }

  @Get('testimonials')
  @ApiOperation({ operationId: 'listTestimonials' })
  @ApiOkResponse({ type: [PublicTestimonialDto] })
  testimonials() {
    return this.content.publicTestimonials();
  }
}
