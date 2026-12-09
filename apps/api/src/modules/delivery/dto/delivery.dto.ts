import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DecimalField, MONEY } from '../../catalog/dto/common.js';
import { DateField } from '../../menus/dto/menu.dto.js';

const TEMPERATURE = /^-?\d{1,2}(\.\d)?$/;

export const EXCEPTION_TYPES = [
  'CUSTOMER_ABSENT',
  'WRONG_ADDRESS',
  'DAMAGED',
  'TEMPERATURE',
  'PAYMENT_REFUSED',
  'MISSING_PACKAGE',
  'EXPIRED',
  'OTHER',
] as const;
export type TExceptionType = (typeof EXCEPTION_TYPES)[number];

// ── Shipments ────────────────────────────────────────────────────────────────

export class ShipmentDto {
  @ApiProperty() id: string;
  @ApiProperty() dispatchDate: string;
  @ApiProperty() windowLabel: string;
  @ApiProperty() windowStartMinute: number;
  @ApiProperty() windowEndMinute: number;
  @ApiProperty() deliveryMode: string;
  @ApiProperty({ type: [String] }) consumptionDates: string[];
  @ApiProperty() customer: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() address: string;
  @ApiProperty({ type: String, nullable: true }) deliveryNotes: string | null;
  @ApiProperty() lat: string;
  @ApiProperty() lng: string;
  @ApiProperty() status: string;
  @ApiProperty() mealCount: number;
  @ApiProperty() unitCount: number;
  @ApiProperty() loadedCount: number;
  @ApiProperty() codAmount: string;
  @ApiProperty() codCollected: boolean;
  @ApiProperty({ type: String, nullable: true }) routeId: string | null;
  @ApiProperty({ type: String, nullable: true }) routeCode: string | null;
  @ApiProperty({ type: String, nullable: true }) stopId: string | null;
  @ApiProperty({ type: Boolean, nullable: true }) onTime: boolean | null;
  @ApiProperty({ type: String, nullable: true }) deliveredAt: string | null;
}

export class SyncShipmentsDto {
  @IsUUID() @ApiProperty() kitchenId: string;
  @DateField('Dispatch (delivery) date') date: string;
}

// ── Routes ───────────────────────────────────────────────────────────────────

export class StopShipmentDto {
  @ApiProperty() id: string;
  @ApiProperty() customer: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() status: string;
  @ApiProperty() unitCount: number;
  @ApiProperty() loadedCount: number;
  @ApiProperty({ type: [String] }) unitCodes: string[];
  @ApiProperty({ type: [String] }) consumptionDates: string[];
  @ApiProperty() codAmount: string;
  @ApiProperty() codCollected: boolean;
  @ApiProperty({ type: String, nullable: true }) deliveryNotes: string | null;
}

export class StopDto {
  @ApiProperty() id: string;
  @ApiProperty() sequence: number;
  @ApiProperty() addressLabel: string;
  @ApiProperty() lat: string;
  @ApiProperty() lng: string;
  @ApiProperty({ type: String, nullable: true }) etaAt: string | null;
  @ApiProperty() windowLabel: string;
  @ApiProperty() windowBreach: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Live estimate while the route runs (ADR 015)',
  })
  liveEtaAt: string | null;
  @ApiProperty({ description: 'The live estimate is after the window' }) liveLate: boolean;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) arrivedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) completedAt: string | null;
  @ApiProperty() navigationUrl: string;
  @ApiProperty({ type: [StopShipmentDto] }) shipments: StopShipmentDto[];
}

export class PathPointDto {
  @ApiProperty() lat: number;
  @ApiProperty() lng: number;
}

/** Line to draw on the map: kitchen, then the stops in order (ADR 027). */
export class RoutePathDto {
  @ApiProperty({ type: [PathPointDto] }) points: PathPointDto[];
  @ApiProperty({ description: 'Where the line comes from (osrm or the straight-line estimate)' })
  source: string;
  @ApiProperty({ description: 'True when the line follows streets' }) roadNetwork: boolean;
}

/** Driver performance over recent routes (ADR 027); null when there is no data yet. */
export class DriverStatsDto {
  @ApiProperty() periodDays: number;
  @ApiProperty() routes: number;
  @ApiProperty() deliveries: number;
  @ApiProperty() failed: number;
  @ApiProperty({ type: Number, nullable: true, description: 'Route time ÷ handled stops' })
  avgMinutesPerDelivery: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Driving between stops' })
  avgTravelMinutes: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Time at the address' })
  avgStopMinutes: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Handed over inside the window' })
  onTimePercent: number | null;
}

export class RouteDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() kitchenId: string;
  @ApiProperty() dispatchDate: string;
  @ApiProperty() windowLabel: string;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) driverUserId: string | null;
  @ApiProperty({ type: String, nullable: true }) driverName: string | null;
  @ApiProperty({ type: String, nullable: true }) vehicleId: string | null;
  @ApiProperty({ type: String, nullable: true }) vehicleName: string | null;
  @ApiProperty() mapProvider: string;
  @ApiProperty({ type: String, nullable: true }) plannedDistanceKm: string | null;
  @ApiProperty({ type: String, nullable: true }) plannedDepartureAt: string | null;
  @ApiProperty({ type: String, nullable: true }) startedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) completedAt: string | null;
  @ApiProperty() stopCount: number;
  @ApiProperty() shipmentCount: number;
  @ApiProperty() breachCount: number;
  @ApiProperty({ description: 'Stops not yet visited whose live estimate is late' })
  liveLateCount: number;
  @ApiProperty({ type: String, nullable: true }) etaUpdatedAt: string | null;
  @ApiProperty({ type: String, nullable: true }) liveEtaSource: string | null;
  @ApiProperty({ type: String, nullable: true }) projectedEndAt: string | null;
  @ApiProperty() codTotal: string;
  @ApiProperty() kitchenLat: string;
  @ApiProperty() kitchenLng: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Navigation through every stop still to visit, in order (ADR 027)',
  })
  navigationUrl: string | null;
  @ApiProperty({ type: [StopDto] }) stops: StopDto[];
}

export class PlanRoutesDto {
  @IsUUID() @ApiProperty() kitchenId: string;
  @DateField('Dispatch date') date: string;
  @IsInt() @Min(1) @Max(60) @ApiProperty({ description: 'Most stops per route' }) maxStops: number;
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    description: 'Overlapping windows (e.g. 18–20 and 19–21) share vans, ordered by window',
  })
  combineWindows?: boolean;
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    description:
      'Only boxes already verified at packing; boxes still being packed wait for a later run',
  })
  readyOnly?: boolean;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({
    type: [String],
    description:
      'Drivers available that day: stops are split between them by neighbourhood (ADR 027)',
  })
  driverUserIds?: string[];
}

export class MoveStopDto {
  @IsUUID()
  @ApiProperty({ description: 'Planned route of the same kitchen and date' })
  toRouteId: string;
}

export class AssignRouteDto {
  @IsUUID() @ApiProperty() driverUserId: string;
  @IsUUID() @ApiProperty() vehicleId: string;
}

export class ReorderStopsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  @ApiProperty({ type: [String] })
  stopIds: string[];
}

// ── Drivers and vehicles ─────────────────────────────────────────────────────

export class VehicleDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() capacityParcels: number;
  @ApiProperty() refrigerated: boolean;
  @ApiProperty({ type: String, nullable: true }) maxTempC: string | null;
  @ApiProperty() isActive: boolean;
}

export class CreateVehicleDto {
  @IsString() @Matches(/^[A-Z0-9-]{2,32}$/) @ApiProperty({ example: 'KG-001' }) code: string;
  @IsString() @MinLength(2) @MaxLength(120) @ApiProperty() name: string;
  @IsInt() @Min(1) @Max(1000) @ApiProperty() capacityParcels: number;
  @IsBoolean() @ApiProperty() refrigerated: boolean;
  @IsOptional() @Matches(TEMPERATURE) @ApiPropertyOptional({ type: String }) maxTempC?: string;
}

export class DriverDto {
  @ApiProperty() userId: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() hasProfile: boolean;
  @ApiProperty({ type: String, nullable: true }) defaultVehicleId: string | null;
  @ApiProperty({ type: DriverStatsDto }) stats: DriverStatsDto;
}

export class UpsertDriverDto {
  @IsBoolean() @ApiProperty() isActive: boolean;
  @IsOptional() @IsUUID() @ApiPropertyOptional() defaultVehicleId?: string;
}

// ── Driver operations ────────────────────────────────────────────────────────

/** Where the driver's map opens when there is no route: their city's kitchen (pickup). */
export class DriverHomeDto {
  @ApiProperty() label: string;
  @ApiProperty() lat: number;
  @ApiProperty() lng: number;
}

export class DriverTodayDto {
  @ApiProperty() date: string;
  @ApiProperty({ type: [RouteDto] }) routes: RouteDto[];
  @ApiProperty({ type: DriverStatsDto }) stats: DriverStatsDto;
  @ApiProperty({ type: DriverHomeDto, nullable: true }) home: DriverHomeDto | null;
}

export class PickupScanDto {
  @IsString()
  @Matches(/^U[0-9A-Z]{8}$/, { message: 'Neispravan kod obroka.' })
  @ApiProperty()
  code: string;
}

export class StartRouteDto {
  @IsString()
  @Matches(TEMPERATURE)
  @ApiProperty({ description: 'Cargo temperature at loading (°C)' })
  temperatureC: string;
}

export class CollectCodDto {
  @IsUUID() @ApiProperty() shipmentId: string;
  @DecimalField(MONEY, '4250.00', 'Cash received (must equal the amount due)') amount: string;
}

export class FailStopDto {
  @IsIn(EXCEPTION_TYPES) @ApiProperty({ enum: EXCEPTION_TYPES }) type: TExceptionType;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() note?: string;
}

export class CashShiftCollectionDto {
  @ApiProperty() orderNumber: string;
  @ApiProperty() customer: string;
  @ApiProperty() amount: string;
  @ApiProperty() collectedAt: string;
  @ApiProperty() routeCode: string;
}

export class CashShiftDto {
  @ApiProperty({ type: String, nullable: true }) id: string | null;
  @ApiProperty() driverUserId: string;
  @ApiProperty() driverName: string;
  @ApiProperty() shiftDate: string;
  @ApiProperty() status: string;
  @ApiProperty() expectedAmount: string;
  @ApiProperty({ type: String, nullable: true }) driverCountedAmount: string | null;
  @ApiProperty({ type: String, nullable: true }) driverNote: string | null;
  @ApiProperty({ type: String, nullable: true }) countedAmount: string | null;
  @ApiProperty({ type: String, nullable: true }) discrepancy: string | null;
  @ApiProperty({ type: String, nullable: true }) reconcileNote: string | null;
  @ApiProperty({ type: String, nullable: true }) reconciledAt: string | null;
  @ApiProperty() openStops: number;
  @ApiProperty({ type: [CashShiftCollectionDto] }) collections: CashShiftCollectionDto[];
}

export class SubmitCashShiftDto {
  @DecimalField(MONEY, '8500.00', 'Cash the driver hands over') countedAmount: string;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() note?: string;
  @IsOptional() @DateField('Shift date (default today)') date?: string;
}

export class ReconcileCashDto {
  @DecimalField(MONEY, '8500.00', 'Cash counted by finance') countedAmount: string;
  @IsOptional() @IsString() @MaxLength(500) @ApiPropertyOptional() note?: string;
}

// ── Exceptions ───────────────────────────────────────────────────────────────

export class DeliveryExceptionDto {
  @ApiProperty() id: string;
  @ApiProperty() type: string;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty() status: string;
  @ApiProperty({ type: String, nullable: true }) resolution: string | null;
  @ApiProperty({ type: String, nullable: true }) resolutionNote: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() shipmentId: string;
  @ApiProperty() dispatchDate: string;
  @ApiProperty() customer: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty() address: string;
  @ApiProperty({ type: String, nullable: true }) useByAt: string | null;
  @ApiProperty() canReattempt: boolean;
}

export class ResolveExceptionDto {
  @IsIn(['REATTEMPT', 'DISCARD']) @ApiProperty({ enum: ['REATTEMPT', 'DISCARD'] }) resolution:
    | 'REATTEMPT'
    | 'DISCARD';
  @IsString() @MinLength(3) @MaxLength(500) @ApiProperty() note: string;
}

// ── Reports ──────────────────────────────────────────────────────────────────

export class ModeCountDto {
  @ApiProperty() mode: string;
  @ApiProperty() shipments: number;
}

export class OperationsDayDto {
  @ApiProperty() date: string;
  @ApiProperty({ description: 'Customers with a meal day on this date' })
  consumingCustomers: number;
  @ApiProperty({ description: 'Meals (portions) to eat on this date' }) meals: number;
  @ApiProperty({ description: 'Portions in production batches dispatched this date' })
  productionPortions: number;
  @ApiProperty({ description: 'Physical boxes (shipments) dispatched this date' }) boxes: number;
  @ApiProperty() uniqueAddresses: number;
  @ApiProperty() stops: number;
  @ApiProperty() routes: number;
  @ApiProperty() couriers: number;
  @ApiProperty({ type: [ModeCountDto] }) modes: ModeCountDto[];
  @ApiProperty() delivered: number;
  @ApiProperty() onTime: number;
  @ApiProperty() late: number;
  @ApiProperty() failed: number;
  @ApiProperty() reattempted: number;
  @ApiProperty() plannedKm: string;
  @ApiProperty() codExpected: string;
  @ApiProperty() codCollected: string;
  @ApiProperty() codOutstanding: string;
}

export class OperationsReportDto {
  @ApiProperty() kitchenId: string;
  @ApiProperty() from: string;
  @ApiProperty() to: string;
  @ApiProperty() activeSubscriptions: number;
  @ApiProperty({ type: [OperationsDayDto] }) days: OperationsDayDto[];
}

// ── Customer ─────────────────────────────────────────────────────────────────

export class ReoptimizeResultDto {
  @ApiProperty({ type: [String] }) before: string[];
  @ApiProperty({ type: [String] }) after: string[];
  @ApiProperty() changed: boolean;
  @ApiProperty({ type: () => RouteDto }) route: RouteDto;
}

export class CustomerDeliveryDto {
  @ApiProperty() deliveryDate: string;
  @ApiProperty() windowLabel: string;
  @ApiProperty({ type: [String] }) consumptionDates: string[];
  @ApiProperty({
    description:
      'SCHEDULED | PREPARING before dispatch planning, then the shipment status (PLANNED … DELIVERED, FAILED)',
  })
  status: string;
  @ApiProperty() orderNumber: string;
  @ApiProperty({ type: String, nullable: true, description: 'Cash to hand over at delivery' })
  codDue: string | null;
  @ApiProperty({ type: String, nullable: true }) deliveredAt: string | null;
  @ApiProperty({ type: String, nullable: true }) problem: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'On the way: expected arrival range, e.g. "18:35–19:05" (ADR 015)',
  })
  etaRange: string | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Deliveries before yours' })
  stopsBefore: number | null;
}
