import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentPrincipal, HouseholdScoped } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { CustomerDeliveriesService } from './customer-deliveries.service.js';
import { CustomerDeliveryDto } from './dto/delivery.dto.js';

@ApiTags('me')
@HouseholdScoped()
@Controller('me')
export class CustomerDeliveriesController {
  constructor(private readonly deliveries: CustomerDeliveriesService) {}

  @Get('deliveries')
  @ApiOperation({ operationId: 'myDeliveries' })
  @ApiOkResponse({ type: [CustomerDeliveryDto] })
  list(@CurrentPrincipal() p: TAuthPrincipal) {
    return this.deliveries.list(p.userId);
  }
}
