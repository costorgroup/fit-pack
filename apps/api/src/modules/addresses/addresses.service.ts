import { HttpStatus, Injectable } from '@nestjs/common';
import { type CustomerAddress, Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { ServiceabilityService } from '../geography/serviceability.service.js';
import { type AddressDto, type AddressInputDto } from './dto/address.dto.js';

type TAddressRow = CustomerAddress & {
  city: { name: string };
  deliveryZone: { name: string } | null;
};

const toDto = (a: TAddressRow): AddressDto => ({
  id: a.id,
  label: a.label,
  street: a.street,
  houseNumber: a.houseNumber,
  postalCode: a.postalCode,
  entrance: a.entrance,
  floor: a.floor,
  apartment: a.apartment,
  intercom: a.intercom,
  deliveryNotes: a.deliveryNotes,
  lat: a.lat.toNumber(),
  lng: a.lng.toNumber(),
  cityId: a.cityId,
  cityName: a.city.name,
  zoneName: a.deliveryZone?.name ?? null,
  isDefault: a.isDefault,
  checkedAt: a.checkedAt.toISOString(),
});

const include = {
  city: { select: { name: true } },
  deliveryZone: { select: { name: true } },
} as const;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const trimOrNull = (v: string | undefined) => (v?.trim() ? v.trim() : null);

@Injectable()
export class AddressesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly serviceability: ServiceabilityService,
  ) {}

  async list(userId: string): Promise<AddressDto[]> {
    const rows = await this.prisma.customerAddress.findMany({
      where: { userId, deletedAt: null },
      include,
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map(toDto);
  }

  /** Coordinates outside every active delivery zone are rejected (spec Phase 1 exit check). */
  private async coverage(input: AddressInputDto, userId: string) {
    const result = await this.serviceability.check(input.lat, input.lng);
    if (!result.serviceable) {
      throw new AppException('ADDRESS_NOT_SERVICEABLE', HttpStatus.UNPROCESSABLE_ENTITY);
    }
    // Every address is in the customer's city (ADR 034); an account without one takes it now.
    const profile = await this.prisma.customerProfile.findUnique({
      where: { userId },
      include: { city: true },
    });
    if (profile?.cityId && profile.cityId !== result.cityId) {
      throw new AppException(
        'ADDRESS_OTHER_CITY',
        HttpStatus.UNPROCESSABLE_ENTITY,
        `Adresa nije u gradu ${profile.city!.name}. Izaberite adresu u svom gradu ili zatražite promenu grada (Profil › Grad dostave).`,
      );
    }
    if (!profile?.cityId) {
      await this.prisma.customerProfile.upsert({
        where: { userId },
        create: { userId, cityId: result.cityId! },
        update: { cityId: result.cityId! },
      });
    }
    return result;
  }

  private fields(input: AddressInputDto) {
    return {
      label: trimOrNull(input.label),
      street: input.street.trim(),
      houseNumber: input.houseNumber.trim(),
      postalCode: trimOrNull(input.postalCode),
      entrance: trimOrNull(input.entrance),
      floor: trimOrNull(input.floor),
      apartment: trimOrNull(input.apartment),
      intercom: trimOrNull(input.intercom),
      deliveryNotes: trimOrNull(input.deliveryNotes),
      lat: new Prisma.Decimal(input.lat.toFixed(6)),
      lng: new Prisma.Decimal(input.lng.toFixed(6)),
      geocodeStatus: input.locationSource,
    };
  }

  async create(userId: string, input: AddressInputDto): Promise<AddressDto> {
    const coverage = await this.coverage(input, userId);
    const row = await this.prisma.$transaction(async (tx) => {
      const count = await tx.customerAddress.count({ where: { userId, deletedAt: null } });
      const isDefault = input.isDefault ?? count === 0;
      if (isDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.create({
        data: {
          ...this.fields(input),
          userId,
          cityId: coverage.cityId,
          serviceAreaId: coverage.serviceAreaId,
          deliveryZoneId: coverage.deliveryZoneId,
          checkedAt: new Date(),
          isDefault,
        },
        include,
      });
    });
    return toDto(row);
  }

  async update(userId: string, id: string, input: AddressInputDto): Promise<AddressDto> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) throw notFound();
    const coverage = await this.coverage(input, userId);
    const row = await this.prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.update({
        where: { id },
        data: {
          ...this.fields(input),
          cityId: coverage.cityId,
          serviceAreaId: coverage.serviceAreaId,
          deliveryZoneId: coverage.deliveryZoneId,
          checkedAt: new Date(),
          ...(input.isDefault !== undefined
            ? { isDefault: input.isDefault || existing.isDefault }
            : {}),
        },
        include,
      });
    });
    return toDto(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!existing) throw notFound();
    await this.prisma.customerAddress.update({
      where: { id },
      data: { deletedAt: new Date(), isDefault: false },
    });
  }
}
