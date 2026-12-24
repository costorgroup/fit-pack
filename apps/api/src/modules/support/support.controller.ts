import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  AllowWithoutLegalAcceptance,
  CurrentPrincipal,
  Public,
  RequirePermissions,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { APP_CONFIG } from '../../config/config.module.js';
import type { TAppConfig } from '../../config/env.js';
import {
  ContactFormDto,
  ContactReceiptDto,
  CreateSupportThreadDto,
  InboundEmailDto,
  InboundResultDto,
  MySupportThreadDto,
  SupportListQueryDto,
  SupportPersonDto,
  SupportSummaryDto,
  SupportTextDto,
  SupportThreadDto,
  SupportThreadSummaryDto,
  UpdateSupportThreadDto,
} from './dto/support.dto.js';
import { SupportService } from './support.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });
const MAX_CLOCK_SKEW_MS = 5 * 60_000;

/** HMAC-SHA256 over "<timestamp>.<raw body>", hex (same scheme as in the Email Worker). */
export const inboundSignature = (secret: string, timestamp: string, raw: Buffer | string) =>
  createHmac('sha256', secret).update(`${timestamp}.`).update(raw).digest('hex');

/**
 * Incoming e-mail from the Cloudflare Email Worker (ADR 032). Off unless INBOUND_EMAIL_SECRET is
 * set; every request is signed and must be fresh (5 minutes), and a Message-ID is stored once.
 */
@ApiTags('support')
@Controller('inbound')
export class InboundEmailController {
  constructor(
    private readonly support: SupportService,
    @Inject(APP_CONFIG) private readonly config: TAppConfig,
  ) {}

  @Post('email')
  @Public()
  @HttpCode(200)
  @ApiExcludeEndpoint()
  receive(
    @Req() req: RawBodyRequest<Request>,
    @Body() dto: InboundEmailDto,
  ): Promise<InboundResultDto> {
    const secret = this.config.email.inboundSecret;
    if (!secret) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const timestamp = String(req.header('x-fp-timestamp') ?? '');
    const signature = String(req.header('x-fp-signature') ?? '');
    const fresh = Math.abs(Date.now() - Number(timestamp) * 1000) <= MAX_CLOCK_SKEW_MS;
    const expected = Buffer.from(inboundSignature(secret, timestamp, req.rawBody ?? ''));
    const given = Buffer.from(signature);
    if (
      !req.rawBody ||
      !fresh ||
      expected.length !== given.length ||
      !timingSafeEqual(expected, given)
    ) {
      throw new AppException('WEBHOOK_INVALID', HttpStatus.UNAUTHORIZED);
    }
    return this.support.ingestEmail(dto);
  }
}

/** Contact form of the public site (ADR 045): every message opens a conversation in the inbox. */
@ApiTags('public')
@Controller('public/contact')
export class ContactFormController {
  constructor(private readonly support: SupportService) {}

  @Post()
  @Public()
  @HttpCode(200)
  @Throttle({ default: { ttl: 10 * 60_000, limit: 5 } })
  @ApiOperation({ operationId: 'sendContactForm', summary: 'Message from the website to support' })
  @ApiOkResponse({ type: ContactReceiptDto })
  async send(@Body() dto: ContactFormDto): Promise<ContactReceiptDto> {
    await this.support.fromWebsite(dto);
    return { received: true };
  }
}

/** Admin › Podrška (permission `support.inbox`). */
@ApiTags('support')
@Controller('admin/support')
@RequirePermissions('support.inbox')
export class AdminSupportController {
  constructor(private readonly support: SupportService) {}

  @Get('threads')
  @ApiOperation({ operationId: 'listSupportThreads' })
  @ApiOkResponse({ type: [SupportThreadSummaryDto] })
  list(@CurrentPrincipal() p: TAuthPrincipal, @Query() q: SupportListQueryDto) {
    return this.support.list(p.userId, q);
  }

  @Get('summary')
  @ApiOperation({ operationId: 'supportSummary', summary: 'Counts for the navigation badge' })
  @ApiOkResponse({ type: SupportSummaryDto })
  summary() {
    return this.support.counts();
  }

  @Get('assignees')
  @ApiOperation({ operationId: 'supportAssignees' })
  @ApiOkResponse({ type: [SupportPersonDto] })
  assignees() {
    return this.support.assignees();
  }

  @Get('threads/:id')
  @ApiOperation({ operationId: 'getSupportThread' })
  @ApiOkResponse({ type: SupportThreadDto })
  get(@Param('id', uuid) id: string) {
    return this.support.get(id);
  }

  @Post('threads/:id/reply')
  @ApiOperation({ operationId: 'replySupportThread', summary: 'Answer the customer by e-mail' })
  @ApiCreatedResponse({ type: SupportThreadDto })
  reply(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: SupportTextDto,
    @Req() req: Request,
  ) {
    return this.support.reply(id, p.userId, dto.text, req);
  }

  @Post('threads/:id/notes')
  @ApiOperation({ operationId: 'noteSupportThread', summary: 'Internal note, never sent' })
  @ApiCreatedResponse({ type: SupportThreadDto })
  note(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: SupportTextDto,
  ) {
    return this.support.note(id, p.userId, dto.text);
  }

  @Patch('threads/:id')
  @ApiOperation({ operationId: 'updateSupportThread', summary: 'Status and assignment' })
  @ApiOkResponse({ type: SupportThreadDto })
  update(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: UpdateSupportThreadDto,
    @Req() req: Request,
  ) {
    return this.support.update(id, p.userId, dto, req);
  }
}

/** The customer's conversations with support (web and phone). */
@ApiTags('support')
@Controller('me/support')
@AllowWithoutLegalAcceptance()
export class MySupportController {
  constructor(private readonly support: SupportService) {}

  @Get('threads')
  @ApiOperation({ operationId: 'mySupportThreads' })
  @ApiOkResponse({ type: [MySupportThreadDto] })
  list(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.support.myThreads(p.userId);
  }

  @Get('threads/:id')
  @ApiOperation({ operationId: 'mySupportThread' })
  @ApiOkResponse({ type: MySupportThreadDto })
  get(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string) {
    return this.support.myThread(p.userId, id);
  }

  @Post('threads')
  @ApiOperation({ operationId: 'createSupportThread', summary: 'Write to support' })
  @ApiCreatedResponse({ type: MySupportThreadDto })
  create(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: CreateSupportThreadDto) {
    return this.support.create(p.userId, dto.subject, dto.text);
  }

  @Post('threads/:id/messages')
  @ApiOperation({ operationId: 'replyMySupportThread' })
  @ApiCreatedResponse({ type: MySupportThreadDto })
  reply(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: SupportTextDto,
  ) {
    return this.support.customerReply(p.userId, id, dto.text);
  }
}
