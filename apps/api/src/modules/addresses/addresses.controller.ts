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
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentPrincipal, HouseholdScoped } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { ErrorResponseDto } from '../../common/exceptions/error-response.dto.js';
import { AddressesService } from './addresses.service.js';
import { AddressDto, AddressInputDto } from './dto/address.dto.js';

@ApiTags('me')
@HouseholdScoped()
@Controller('me/addresses')
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  @ApiOperation({ operationId: 'listMyAddresses' })
  @ApiOkResponse({ type: [AddressDto] })
  list(@CurrentPrincipal() p: TAuthPrincipal): Promise<AddressDto[]> {
    return this.addresses.list(p.userId);
  }

  @Post()
  @ApiOperation({ operationId: 'createMyAddress' })
  @ApiCreatedResponse({ type: AddressDto })
  @ApiUnprocessableEntityResponse({
    type: ErrorResponseDto,
    description: 'ADDRESS_NOT_SERVICEABLE or validation',
  })
  create(@CurrentPrincipal() p: TAuthPrincipal, @Body() dto: AddressInputDto): Promise<AddressDto> {
    return this.addresses.create(p.userId, dto);
  }

  @Patch(':id')
  @ApiOperation({ operationId: 'updateMyAddress' })
  @ApiOkResponse({ type: AddressDto })
  update(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddressInputDto,
  ): Promise<AddressDto> {
    return this.addresses.update(p.userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ operationId: 'deleteMyAddress' })
  @ApiNoContentResponse()
  remove(
    @CurrentPrincipal() p: TAuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    return this.addresses.remove(p.userId, id);
  }
}
