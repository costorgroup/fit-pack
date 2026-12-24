import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { type Prisma } from '../../generated/prisma/client.js';
import { AppException } from '../../common/exceptions/app.exception.js';
import { Clock } from '../../common/time/clock.js';
import { addDays, localDateOf, toDbDate } from '../../common/time/local-date.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from '../catalog/calc/decimal.js';
import { utilisation } from '../menus/calc/capacity.js';
import { kitchenLoads } from '../menus/safety-data.js';
import { effectivePriceBook } from '../pricing/price-books.service.js';
import type {
  AdminKitchenDto,
  CityLaunchDto,
  CreateCityDto,
  CreateServiceAreaDto,
  GeographyOverviewDto,
  KitchenLinkDto,
  KitchenLoadDto,
  LaunchCheckDto,
  SaveKitchenDto,
  SaveZoneDto,
  SetSafetyStatusDto,
  UpdateCityDto,
  UpdateServiceAreaDto,
} from './dto/admin-geography.dto.js';
import { boundingBox, parseZoneGeometry } from './geo.js';

type TDb = Prisma.TransactionClient;
const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const conflict = (message: string) => new AppException('CONFLICT', HttpStatus.CONFLICT, message);
const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });
const coordinate = (v: number) => v.toFixed(6);

/**
 * Multi-city configuration (spec §20.4 #9, Phase 8, ADR 014): cities, service areas, delivery
 * zone polygons, kitchens with daily capacity and the areas they serve — all data, no code.
 * A city or service area goes live only when its launch checklist passes.
 */
@Injectable()
export class AdminGeographyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  // ── Overview ────────────────────────────────────────────────────────────────

  async overview(): Promise<GeographyOverviewDto> {
    const cities = await this.prisma.city.findMany({
      include: {
        serviceAreas: {
          include: { zones: { orderBy: { priority: 'asc' } }, kitchens: true },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
    const kitchens = await this.prisma.kitchen.findMany({
      include: { city: true, serviceAreas: { orderBy: { priority: 'asc' } } },
      orderBy: { name: 'asc' },
    });
    return {
      cities: cities.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        code: c.code,
        isActive: c.isActive,
        centerLat: dec(c.centerLat).toFixed(6),
        centerLng: dec(c.centerLng).toFixed(6),
        serviceAreas: c.serviceAreas.map((a) => ({
          id: a.id,
          name: a.name,
          status: a.status,
          zones: a.zones.map((z) => ({
            id: z.id,
            name: z.name,
            isActive: z.isActive,
            priority: z.priority,
            geometry: z.geometry as Record<string, unknown>,
          })),
          kitchenIds: a.kitchens.map((k) => k.kitchenId),
        })),
      })),
      kitchens: kitchens.map((k) => this.kitchenDto(k)),
    };
  }

  private kitchenDto = (
    k: Prisma.KitchenGetPayload<{ include: { city: true; serviceAreas: true } }>,
  ): AdminKitchenDto => ({
    id: k.id,
    cityId: k.cityId,
    cityName: k.city.name,
    name: k.name,
    addressLine: k.addressLine,
    lat: dec(k.lat).toFixed(6),
    lng: dec(k.lng).toFixed(6),
    isActive: k.isActive,
    safetyStatus: k.safetyStatus,
    dailyCapacityPortions: k.dailyCapacityPortions,
    serviceAreas: k.serviceAreas.map((l) => ({
      serviceAreaId: l.serviceAreaId,
      priority: l.priority,
    })),
  });

  // ── Cities ──────────────────────────────────────────────────────────────────

  async createCity(dto: CreateCityDto, actorId: string, req: Request) {
    if (
      await this.prisma.city.findFirst({ where: { OR: [{ slug: dto.slug }, { code: dto.code }] } })
    ) {
      throw conflict('Grad sa ovom oznakom ili adresom već postoji.');
    }
    const city = await this.prisma.city.create({
      data: {
        name: dto.name.trim(),
        slug: dto.slug,
        code: dto.code,
        centerLat: coordinate(dto.centerLat),
        centerLng: coordinate(dto.centerLng),
      },
    });
    await this.audit.record({
      action: 'city.create',
      entityType: 'City',
      entityId: city.id,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.overview();
  }

  async updateCity(id: string, dto: UpdateCityDto, actorId: string, req: Request) {
    const city = await this.prisma.city.findUnique({ where: { id } });
    if (!city) throw notFound();
    if (dto.isActive && !city.isActive) {
      const launch = await this.launch(id);
      const missing = launch.checks.filter((c) => !c.ok && c.key !== 'city-active');
      if (missing.length) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          `Grad još nije spreman: ${missing.map((m) => m.title).join('; ')}.`,
        );
      }
    }
    await this.prisma.city.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        isActive: dto.isActive,
        centerLat: coordinate(dto.centerLat),
        centerLng: coordinate(dto.centerLng),
      },
    });
    await this.audit.record({
      action: 'city.update',
      entityType: 'City',
      entityId: id,
      actorUserId: actorId,
      before: { isActive: city.isActive },
      after: dto,
      request: req,
    });
    return this.overview();
  }

  // ── Service areas and zones ────────────────────────────────────────────────

  async createArea(dto: CreateServiceAreaDto, actorId: string, req: Request) {
    if (!(await this.prisma.city.findUnique({ where: { id: dto.cityId } }))) throw notFound();
    const area = await this.prisma.serviceArea.create({
      data: { cityId: dto.cityId, name: dto.name.trim() },
    });
    await this.audit.record({
      action: 'service_area.create',
      entityType: 'ServiceArea',
      entityId: area.id,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.overview();
  }

  async updateArea(id: string, dto: UpdateServiceAreaDto, actorId: string, req: Request) {
    const area = await this.prisma.serviceArea.findUnique({
      where: { id },
      include: { zones: { where: { isActive: true } }, kitchens: { include: { kitchen: true } } },
    });
    if (!area) throw notFound();
    if (dto.status === 'ACTIVE') {
      if (!area.zones.length) throw conflict('Oblast nema aktivnu zonu dostave.');
      if (!area.kitchens.some((k) => k.kitchen.isActive))
        throw conflict('Oblast nema aktivnu kuhinju.');
    }
    await this.prisma.serviceArea.update({
      where: { id },
      data: { name: dto.name.trim(), status: dto.status },
    });
    await this.audit.record({
      action: 'service_area.update',
      entityType: 'ServiceArea',
      entityId: id,
      actorUserId: actorId,
      before: { status: area.status },
      after: dto,
      request: req,
    });
    return this.overview();
  }

  private geometry(value: Record<string, unknown>) {
    try {
      const geometry = parseZoneGeometry(value);
      return { geometry, box: boundingBox(geometry) };
    } catch (error) {
      throw invalid(
        'geometry',
        `Neispravan GeoJSON poligon: ${error instanceof Error ? error.message : 'nepoznata greška'}.`,
      );
    }
  }

  async saveZone(id: string | null, dto: SaveZoneDto, actorId: string, req: Request) {
    const { geometry, box } = this.geometry(dto.geometry);
    const data = {
      name: dto.name.trim(),
      geometry: geometry as unknown as Prisma.InputJsonValue,
      minLat: coordinate(box.minLat),
      maxLat: coordinate(box.maxLat),
      minLng: coordinate(box.minLng),
      maxLng: coordinate(box.maxLng),
      priority: dto.priority,
      isActive: dto.isActive,
    };
    let zoneId = id;
    if (id) {
      if (!(await this.prisma.deliveryZone.findUnique({ where: { id } }))) throw notFound();
      await this.prisma.deliveryZone.update({ where: { id }, data });
    } else {
      if (!dto.serviceAreaId) throw invalid('serviceAreaId', 'Izaberite oblast.');
      if (!(await this.prisma.serviceArea.findUnique({ where: { id: dto.serviceAreaId } })))
        throw notFound();
      zoneId = (
        await this.prisma.deliveryZone.create({
          data: { ...data, serviceAreaId: dto.serviceAreaId },
        })
      ).id;
    }
    await this.audit.record({
      action: id ? 'zone.update' : 'zone.create',
      entityType: 'DeliveryZone',
      entityId: zoneId,
      actorUserId: actorId,
      after: { name: dto.name, box, isActive: dto.isActive },
      request: req,
    });
    return this.overview();
  }

  // ── Kitchens ────────────────────────────────────────────────────────────────

  async saveKitchen(id: string | null, dto: SaveKitchenDto, actorId: string, req: Request) {
    const data = {
      name: dto.name.trim(),
      addressLine: dto.addressLine.trim(),
      lat: coordinate(dto.lat),
      lng: coordinate(dto.lng),
      isActive: dto.isActive,
      dailyCapacityPortions: dto.dailyCapacityPortions ?? null,
    };
    let kitchenId = id;
    if (id) {
      if (!(await this.prisma.kitchen.findUnique({ where: { id } }))) throw notFound();
      await this.prisma.kitchen.update({ where: { id }, data });
    } else {
      if (!dto.cityId || !(await this.prisma.city.findUnique({ where: { id: dto.cityId } }))) {
        throw invalid('cityId', 'Izaberite grad.');
      }
      // A new kitchen starts unapproved: food safety approves it separately.
      kitchenId = (await this.prisma.kitchen.create({ data: { ...data, cityId: dto.cityId } })).id;
    }
    await this.audit.record({
      action: id ? 'kitchen.update' : 'kitchen.create',
      entityType: 'Kitchen',
      entityId: kitchenId,
      actorUserId: actorId,
      after: dto,
      request: req,
    });
    return this.overview();
  }

  /** Replaces the service areas a kitchen serves (only areas of its own city). */
  async setLinks(id: string, links: KitchenLinkDto[], actorId: string, req: Request) {
    const kitchen = await this.prisma.kitchen.findUnique({ where: { id } });
    if (!kitchen) throw notFound();
    const areas = await this.prisma.serviceArea.findMany({
      where: { id: { in: links.map((l) => l.serviceAreaId) } },
    });
    if (
      areas.length !== new Set(links.map((l) => l.serviceAreaId)).size ||
      areas.some((a) => a.cityId !== kitchen.cityId)
    ) {
      throw invalid('links', 'Kuhinja može da služi samo oblasti svog grada.');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.kitchenServiceArea.deleteMany({ where: { kitchenId: id } });
      if (links.length) {
        await tx.kitchenServiceArea.createMany({
          data: links.map((l) => ({
            kitchenId: id,
            serviceAreaId: l.serviceAreaId,
            priority: l.priority,
          })),
        });
      }
      await this.audit.record(
        {
          action: 'kitchen.service_areas',
          entityType: 'Kitchen',
          entityId: id,
          actorUserId: actorId,
          after: { links },
          request: req,
        },
        tx,
      );
    });
    return this.overview();
  }

  /** Food-safety approval of a kitchen (inspection/HACCP evidence in the reason). */
  async setSafetyStatus(id: string, dto: SetSafetyStatusDto, actorId: string, req: Request) {
    const kitchen = await this.prisma.kitchen.findUnique({ where: { id } });
    if (!kitchen) throw notFound();
    await this.prisma.kitchen.update({ where: { id }, data: { safetyStatus: dto.status } });
    await this.audit.record({
      action: 'kitchen.safety_status',
      entityType: 'Kitchen',
      entityId: id,
      actorUserId: actorId,
      before: { safetyStatus: kitchen.safetyStatus },
      after: { safetyStatus: dto.status },
      reason: dto.reason,
      request: req,
    });
    return this.overview();
  }

  // ── Launch checklist and load ───────────────────────────────────────────────

  async launch(cityId: string): Promise<CityLaunchDto> {
    const db: TDb = this.prisma;
    const city = await db.city.findUnique({
      where: { id: cityId },
      include: {
        serviceAreas: {
          include: {
            zones: { where: { isActive: true } },
            kitchens: { include: { kitchen: true } },
            deliveryModes: { where: { isEnabled: true } },
            deliveryPeriods: { include: { windows: { where: { isActive: true } } } },
          },
        },
      },
    });
    if (!city) throw notFound();
    const today = localDateOf(this.clock.now());
    const areas = city.serviceAreas.filter((a) => a.status === 'ACTIVE');
    const kitchens = [
      ...new Map(
        areas
          .flatMap((a) => a.kitchens.map((l) => l.kitchen))
          .filter((k) => k.isActive)
          .map((k) => [k.id, k]),
      ).values(),
    ];
    const allergenCount = await db.allergen.count({ where: { isActive: true } });
    const checks: LaunchCheckDto[] = [];
    const add = (key: string, title: string, ok: boolean, detail: string, href: string) =>
      checks.push({ key, title, ok, detail, href });
    const names = (list: { name: string }[]) => list.map((x) => x.name).join(', ');

    add(
      'areas',
      'Aktivna oblast dostave',
      areas.length > 0,
      `Aktivno: ${areas.length} od ${city.serviceAreas.length}`,
      '/settings/zones',
    );
    const noZone = areas.filter((a) => a.zones.length === 0);
    add(
      'zones',
      'Zone (poligoni) u svakoj oblasti',
      areas.length > 0 && !noZone.length,
      noZone.length ? `Bez zone: ${names(noZone)}` : 'U redu',
      '/settings/zones',
    );
    const noKitchen = areas.filter((a) => !a.kitchens.some((l) => l.kitchen.isActive));
    add(
      'kitchens',
      'Aktivna kuhinja za svaku oblast',
      areas.length > 0 && !noKitchen.length,
      noKitchen.length ? `Bez kuhinje: ${names(noKitchen)}` : `Kuhinje: ${kitchens.length}`,
      '/settings/kitchens',
    );
    const unapproved = kitchens.filter((k) => k.safetyStatus !== 'APPROVED');
    add(
      'kitchen-safety',
      'Bezbednosno odobrenje kuhinja',
      kitchens.length > 0 && !unapproved.length,
      unapproved.length ? `Nije odobreno: ${names(unapproved)}` : 'U redu',
      '/settings/kitchens',
    );
    const noMatrix: string[] = [];
    const noHolding: string[] = [];
    const noMenu: string[] = [];
    const noStorage: string[] = [];
    const noCutoff: string[] = [];
    for (const k of kitchens) {
      if (
        (await db.kitchenAllergenCapability.count({ where: { kitchenId: k.id } })) < allergenCount
      )
        noMatrix.push(k.name);
      if (
        !(await db.recipeKitchenCapability.count({ where: { kitchenId: k.id, revokedAt: null } }))
      )
        noHolding.push(k.name);
      if (
        !(await db.menuCycle.count({
          where: {
            kitchenId: k.id,
            status: 'PUBLISHED',
            // A repeating menu (no end date) covers every future day (ADR 025).
            OR: [{ endDate: null }, { endDate: { gte: toDbDate(addDays(today, 7)) } }],
          },
        }))
      )
        noMenu.push(k.name);
      if (!(await db.storageLocation.count({ where: { kitchenId: k.id, isActive: true } })))
        noStorage.push(k.name);
      if (
        !(await db.cutoffPolicy.count({ where: { kitchenId: k.id, operation: 'MEAL_SELECTION' } }))
      )
        noCutoff.push(k.name);
    }
    add(
      'allergen-matrix',
      'Matrica alergena (svi alergeni)',
      kitchens.length > 0 && !noMatrix.length,
      noMatrix.length ? `Nepotpuna: ${noMatrix.join(', ')}` : 'U redu',
      '/kitchen-safety',
    );
    add(
      'holding',
      'Validirano vreme čuvanja recepata',
      kitchens.length > 0 && !noHolding.length,
      noHolding.length ? `Bez validacija: ${noHolding.join(', ')}` : 'U redu',
      '/kitchen-safety/holding',
    );
    add(
      'menu',
      'Objavljen meni za narednih 7 dana',
      kitchens.length > 0 && !noMenu.length,
      noMenu.length ? `Bez menija: ${noMenu.join(', ')}` : 'U redu',
      '/menus',
    );
    add(
      'cutoffs',
      'Rokovi za izbor obroka',
      kitchens.length > 0 && !noCutoff.length,
      noCutoff.length ? `Bez rokova: ${noCutoff.join(', ')}` : 'U redu',
      '/kitchen-schedule',
    );
    add(
      'storage',
      'Skladišne lokacije',
      kitchens.length > 0 && !noStorage.length,
      noStorage.length ? `Bez lokacija: ${noStorage.join(', ')}` : 'U redu',
      '/inventory',
    );
    const noDelivery = areas.filter(
      (a) =>
        !a.deliveryModes.some((m) =>
          a.deliveryPeriods.some((p) => p.mode === m.mode && p.windows.length > 0),
        ),
    );
    add(
      'delivery',
      'Način dostave sa terminima',
      areas.length > 0 && !noDelivery.length,
      noDelivery.length ? `Bez termina: ${names(noDelivery)}` : 'U redu',
      '/delivery-settings/windows',
    );
    const book = await effectivePriceBook(db, cityId, this.clock.now());
    add(
      'price-book',
      'Objavljen cenovnik za grad',
      !!book,
      book ? `Važi: ${book.name}` : 'Nema važećeg cenovnika',
      '/price-books',
    );
    const vans = await db.vehicle.count({ where: { cityId, isActive: true, refrigerated: true } });
    const drivers = await db.driverProfile.count({ where: { cityId, isActive: true } });
    add(
      'fleet',
      'Rashlađeno vozilo i vozač',
      vans > 0 && drivers > 0,
      `Rashlađena vozila: ${vans} · vozači: ${drivers}`,
      '/drivers',
    );
    add(
      'city-active',
      'Grad vidljiv kupcima',
      city.isActive,
      city.isActive ? 'Aktivan' : 'Nije aktiviran',
      '/settings',
    );
    return { cityId, cityName: city.name, ready: checks.every((c) => c.ok), checks };
  }

  /** Planned meals per kitchen and day vs daily capacity (multi-kitchen view). */
  async load(from: string, days: number): Promise<KitchenLoadDto[]> {
    const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
    const kitchens = await this.prisma.kitchen.findMany({
      include: { city: true },
      orderBy: [{ city: { name: 'asc' } }, { name: 'asc' }],
    });
    const loads = await kitchenLoads(
      this.prisma,
      kitchens.map((k) => k.id),
      dates,
    );
    return kitchens.map((k) => ({
      kitchenId: k.id,
      kitchenName: k.name,
      cityName: k.city.name,
      dailyCapacityPortions: k.dailyCapacityPortions,
      isActive: k.isActive,
      days: dates.map((date) => {
        const meals = loads.get(`${k.id}|${date}`) ?? 0;
        return { date, meals, utilisation: utilisation(meals, k.dailyCapacityPortions) };
      }),
    }));
  }
}
