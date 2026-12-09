import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthRateLimit, CurrentPrincipal, Public } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { HttpStatus } from '@nestjs/common';
import {
  ClaimHouseholdProfileDto,
  CopyHouseholdDataDto,
  HouseholdClaimInfoDto,
  HouseholdDto,
  InviteHouseholdMemberDto,
  SaveHouseholdMemberDto,
} from './dto/household.dto.js';
import { HouseholdService } from './household.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

const customer = (p: TAuthPrincipal) => {
  if (p.audience !== 'CUSTOMER') throw new AppException('FORBIDDEN', HttpStatus.FORBIDDEN);
  return p.userId;
};

/** The signed-in customer's household (never acts for a member). */
@ApiTags('household')
@Controller('me/household')
export class HouseholdController {
  constructor(private readonly household: HouseholdService) {}

  @Get()
  @ApiOperation({ operationId: 'getHousehold' })
  @ApiOkResponse({ type: HouseholdDto })
  get(@CurrentPrincipal() p: TAuthPrincipal): Promise<HouseholdDto> {
    return this.household.overview(customer(p));
  }

  @Post('members')
  @ApiOperation({ operationId: 'addHouseholdMember' })
  @ApiOkResponse({ type: HouseholdDto })
  add(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: SaveHouseholdMemberDto,
    @Req() req: Request,
  ): Promise<HouseholdDto> {
    return this.household.add(customer(p), dto, req);
  }

  @Patch('members/:id')
  @ApiOperation({ operationId: 'updateHouseholdMember' })
  @ApiOkResponse({ type: HouseholdDto })
  update(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: SaveHouseholdMemberDto,
    @Req() req: Request,
  ): Promise<HouseholdDto> {
    return this.household.update(customer(p), id, dto, req);
  }

  @Delete('members/:id')
  @ApiOperation({ operationId: 'removeHouseholdMember' })
  @ApiOkResponse({ type: HouseholdDto })
  remove(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Req() req: Request,
  ): Promise<HouseholdDto> {
    return this.household.remove(customer(p), id, req);
  }

  @Post('copy')
  @ApiOperation({
    operationId: 'copyHouseholdData',
    summary: 'Take over address, foods to avoid or (as a suggestion) allergens from another person',
  })
  @ApiOkResponse({ type: HouseholdDto })
  copy(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Body() dto: CopyHouseholdDataDto,
    @Req() req: Request,
  ): Promise<HouseholdDto> {
    return this.household.copy(customer(p), dto, req);
  }

  @Post('members/:id/invite')
  @ApiOperation({
    operationId: 'inviteHouseholdMember',
    summary: 'E-mail a link so the person takes over the profile with their own login',
  })
  @ApiOkResponse({ type: HouseholdDto })
  invite(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: InviteHouseholdMemberDto,
    @Req() req: Request,
  ): Promise<HouseholdDto> {
    return this.household.invite(customer(p), id, dto.email, req);
  }

  @Delete('members/:id/invite')
  @ApiOperation({ operationId: 'cancelHouseholdInvite' })
  @ApiOkResponse({ type: HouseholdDto })
  cancelInvite(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Req() req: Request,
  ): Promise<HouseholdDto> {
    return this.household.cancelInvite(customer(p), id, req);
  }
}

/** Public: the invited person takes over the profile (ADR 020). */
@ApiTags('household')
@Controller('auth/household-claim')
export class HouseholdClaimController {
  constructor(private readonly household: HouseholdService) {}

  @Get()
  @Public()
  @AuthRateLimit()
  @ApiOperation({ operationId: 'getHouseholdClaim' })
  @ApiOkResponse({ type: HouseholdClaimInfoDto })
  info(@Query('token') token: string): Promise<HouseholdClaimInfoDto> {
    return this.household.claimInfo(typeof token === 'string' ? token.slice(0, 128) : '');
  }

  @Post()
  @Public()
  @AuthRateLimit()
  @HttpCode(204)
  @ApiOperation({ operationId: 'claimHouseholdProfile' })
  @ApiNoContentResponse()
  async claim(@Body() dto: ClaimHouseholdProfileDto, @Req() req: Request): Promise<void> {
    await this.household.claim(dto, req);
  }
}
