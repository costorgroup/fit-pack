import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { DemandService } from './demand.service.js';
import { InventoryController } from './inventory.controller.js';
import { PackingService } from './packing.service.js';
import { ProcurementService } from './procurement.service.js';
import { ProductionController } from './production.controller.js';
import { ProductionService } from './production.service.js';
import { StockService } from './stock.service.js';
import { TraceabilityService } from './traceability.service.js';

/** Phase 5: production planning, inventory, procurement, packing and traceability (ADR 011). */
@Module({
  imports: [SubscriptionsModule],
  controllers: [ProductionController, InventoryController],
  providers: [
    DemandService,
    StockService,
    ProductionService,
    PackingService,
    ProcurementService,
    TraceabilityService,
  ],
  exports: [StockService, ProductionService, DemandService],
})
export class KitchenModule {}
