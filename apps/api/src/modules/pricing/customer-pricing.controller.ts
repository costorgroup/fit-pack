import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentPrincipal, HouseholdScoped, Public } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { loadPlanDraft } from '../onboarding/plan-draft.js';
import {
  CreateQuoteDto,
  PlanOptionsDto,
  PublicPlansDto,
  QuoteDto,
  QuoteValidationDto,
} from './dto/pricing.dto.js';
import { PlanOptionsService } from './plan-options.service.js';
import { QuotesService } from './quotes.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('plans')
@HouseholdScoped()
@Controller()
export class CustomerPricingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly options: PlanOptionsService,
    private readonly quotes: QuotesService,
  ) {}

  @Get('public/plans')
  @Public()
  @ApiOperation({ operationId: 'getPublicPlans', summary: 'Published packages and gross prices' })
  @ApiQuery({ name: 'city', required: true, example: 'kragujevac' })
  @ApiOkResponse({ type: PublicPlansDto })
  publicPlans(@Query('city') city: string): Promise<PublicPlansDto> {
    return this.options.publicPlans(String(city ?? '').slice(0, 64));
  }

  @Get('me/plan-options')
  @ApiOperation({ operationId: 'getMyPlanOptions' })
  @ApiQuery({ name: 'addressId', required: false })
  @ApiOkResponse({ type: PlanOptionsDto })
  async planOptions(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Query('addressId') addressId?: string,
  ): Promise<PlanOptionsDto> {
    if (addressId && !isUUID(addressId, 4))
      throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const draft = addressId ? null : await loadPlanDraft(this.prisma, p.userId);
    return this.options.forUser(p.userId, addressId ?? draft?.addressId ?? null);
  }

  @Post('quotes')
  @HttpCode(201)
  @ApiOperation({ operationId: 'createQuote' })
  @ApiOkResponse({ type: QuoteDto })
  create(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: CreateQuoteDto): Promise<QuoteDto> {
    return this.quotes.create(p.userId, p.emailVerified, dto);
  }

  @Get('quotes/:id')
  @ApiOperation({ operationId: 'getQuote' })
  @ApiOkResponse({ type: QuoteDto })
  get(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string): Promise<QuoteDto> {
    return this.quotes.get(p.userId, id);
  }

  @Post('quotes/:id/validate')
  @HttpCode(200)
  @ApiOperation({ operationId: 'validateQuote' })
  @ApiOkResponse({ type: QuoteValidationDto })
  validate(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
  ): Promise<QuoteValidationDto> {
    return this.quotes.validate(p.userId, p.emailVerified, id);
  }
}
