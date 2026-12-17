import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { CustomerCityService } from './customer-city.service.js';
import {
  AdminCityChangeDto,
  ApproveCityChangeDto,
  ChooseCityDto,
  CityChangeQueryDto,
  CustomerCityDto,
  MyCityDto,
  RejectCityChangeDto,
  RequestCityChangeDto,
  StaffCityChangeDto,
} from './dto/customer-city.dto.js';

const uuid = new ParseUUIDPipe({ version: '4' });

/** The signed-in customer's city (ADR 034). */
@ApiTags('city')
@Controller('me')
export class MyCityController {
  constructor(private readonly cities: CustomerCityService) {}

  @Get('city')
  @ApiOperation({ operationId: 'getMyCity' })
  @ApiOkResponse({ type: MyCityDto })
  get(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.cities.mine(p.userId);
  }

  @Put('city')
  @ApiOperation({ operationId: 'chooseMyCity', summary: 'Before the first order only' })
  @ApiOkResponse({ type: MyCityDto })
  choose(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: ChooseCityDto) {
    return this.cities.choose(p.userId, dto.cityId);
  }

  @Post('city-change-requests')
  @HttpCode(200)
  @ApiOperation({ operationId: 'requestCityChange' })
  @ApiOkResponse({ type: MyCityDto })
  request(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: RequestCityChangeDto) {
    return this.cities.request(p.userId, dto.toCityId, dto.timing, dto.note);
  }

  @Post('city-change-requests/:id/withdraw')
  @HttpCode(200)
  @ApiOperation({ operationId: 'withdrawCityChange' })
  @ApiOkResponse({ type: MyCityDto })
  withdraw(@CurrentPrincipal() p: TAuthPrincipal, @Param('id', uuid) id: string) {
    return this.cities.withdraw(p.userId, id);
  }
}

/** Staff: customers' cities and their change requests (ADR 034). */
@ApiTags('city')
@Controller('admin')
export class AdminCityController {
  constructor(private readonly cities: CustomerCityService) {}

  @Get('city-change-requests')
  @RequirePermissions('customers.read')
  @ApiOperation({ operationId: 'listCityChanges' })
  @ApiOkResponse({ type: [AdminCityChangeDto] })
  list(@Query() q: CityChangeQueryDto) {
    return this.cities.listForStaff(q.status ?? 'OPEN');
  }

  @Post('city-change-requests/:id/approve')
  @HttpCode(200)
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'approveCityChange' })
  @ApiOkResponse({ type: [AdminCityChangeDto] })
  approve(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: ApproveCityChangeDto,
    @Req() req: Request,
  ) {
    return this.cities.approve(p.userId, id, dto.timing, dto.reason, req);
  }

  @Post('city-change-requests/:id/reject')
  @HttpCode(200)
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'rejectCityChange' })
  @ApiOkResponse({ type: [AdminCityChangeDto] })
  reject(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: RejectCityChangeDto,
    @Req() req: Request,
  ) {
    return this.cities.reject(p.userId, id, dto.reason, req);
  }

  @Get('customers/:id/city')
  @RequirePermissions('customers.read')
  @ApiOperation({ operationId: 'getCustomerCity' })
  @ApiOkResponse({ type: CustomerCityDto })
  customer(@Param('id', uuid) id: string) {
    return this.cities.forStaff(id);
  }

  @Put('customers/:id/city')
  @RequirePermissions('customers.write')
  @ApiOperation({ operationId: 'changeCustomerCity' })
  @ApiOkResponse({ type: CustomerCityDto })
  change(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', uuid) id: string,
    @Body() dto: StaffCityChangeDto,
    @Req() req: Request,
  ) {
    return this.cities.changeByStaff(p.userId, id, dto.toCityId, dto.timing, dto.reason, req);
  }
}
