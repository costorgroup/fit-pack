import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { type Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { dec } from './calc/decimal.js';
import { toCanonical } from './calc/units.js';
import type {
  CreatePackagingDto,
  CreateSupplierDto,
  CreateSupplierItemDto,
  DeleteResultDto,
  PackagingDto,
  PackagingPriceInputDto,
  PriceInputDto,
  SupplierContactDto,
  SupplierContactInputDto,
  SupplierDetailDto,
  SupplierDto,
  SupplierItemDto,
  UpdatePackagingDto,
  UpdateSupplierDto,
  UpdateSupplierItemDto,
} from './dto/supplier.dto.js';
import { IngredientsService, toPriceDto } from './ingredients.service.js';

const notFound = () => new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
const isCurrent = (p: { validFrom: Date; validTo: Date | null }, now: Date) =>
  p.validFrom <= now && (!p.validTo || p.validTo > now);
const opt = (v: string | null | undefined) => (v === undefined ? undefined : v?.trim() || null);

type TPriceTable = 'supplierPrice' | 'packagingPrice';

const SUPPLIER_INCLUDE = {
  contacts: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
  _count: { select: { items: { where: { deletedAt: null } } } },
} satisfies Prisma.SupplierInclude;
type TSupplierRow = Prisma.SupplierGetPayload<{ include: typeof SUPPLIER_INCLUDE }>;

const contactFields = (c: SupplierContactInputDto) => ({
  name: c.name.trim(),
  role: c.role?.trim() || null,
  email: c.email?.trim().toLowerCase() || null,
  phone: c.phone?.trim() || null,
  notes: c.notes?.trim() || null,
});

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Suppliers ───────────────────────────────────────────────────────────────

  private contactDto(c: Prisma.SupplierContactGetPayload<object>): SupplierContactDto {
    return {
      id: c.id,
      name: c.name,
      role: c.role,
      email: c.email,
      phone: c.phone,
      isPrimary: c.isPrimary,
      notes: c.notes,
    };
  }

  private supplierDto(s: TSupplierRow): SupplierDto {
    const primary = s.contacts.find((c) => c.isPrimary) ?? s.contacts[0] ?? null;
    return {
      id: s.id,
      name: s.name,
      taxId: s.taxId,
      registrationNumber: s.registrationNumber,
      address: s.address,
      website: s.website,
      bankAccount: s.bankAccount,
      primaryContact: primary ? this.contactDto(primary) : null,
      contactCount: s.contacts.length,
      leadTimeDays: s.leadTimeDays,
      minimumOrderRsd: s.minimumOrderRsd?.toFixed(2) ?? null,
      status: s.status,
      notes: s.notes,
      itemCount: s._count.items,
    };
  }

  async list(): Promise<SupplierDto[]> {
    const rows = await this.prisma.supplier.findMany({
      where: { deletedAt: null },
      include: SUPPLIER_INCLUDE,
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    });
    return rows.map((r) => this.supplierDto(r));
  }

  private async findSupplier(id: string) {
    const row = await this.prisma.supplier.findUnique({ where: { id, deletedAt: null } });
    if (!row) throw notFound();
    return row;
  }

  async get(id: string): Promise<SupplierDetailDto> {
    const now = new Date();
    const row = await this.prisma.supplier.findUnique({
      where: { id, deletedAt: null },
      include: {
        ...SUPPLIER_INCLUDE,
        items: {
          where: { deletedAt: null },
          include: {
            ingredient: true,
            prices: { orderBy: { validFrom: 'desc' } },
          },
          orderBy: { ingredient: { name: 'asc' } },
        },
      },
    });
    if (!row) throw notFound();
    const ordered = await this.orderedItemIds(row.items.map((i) => i.id));
    const items: SupplierItemDto[] = row.items.map((item) => {
      const current = item.prices.find((p) => isCurrent(p, now)) ?? null;
      const yieldFactor = dec(item.edibleYield ?? item.ingredient.defaultEdibleYield);
      let unitCost: string | null = null;
      let edibleUnitCost: string | null = null;
      if (current) {
        try {
          const perUnit = dec(current.amount).div(
            toCanonical(dec(item.packQuantity), item.packUnit, {
              canonicalUnit: item.ingredient.canonicalUnit,
              densityGPerMl: item.ingredient.densityGPerMl
                ? dec(item.ingredient.densityGPerMl)
                : null,
              pieceWeightG: item.ingredient.pieceWeightG ? dec(item.ingredient.pieceWeightG) : null,
            }),
          );
          unitCost = perUnit.toDecimalPlaces(6).toFixed(6);
          edibleUnitCost = perUnit.div(yieldFactor).toDecimalPlaces(6).toFixed(6);
        } catch {
          unitCost = null;
        }
      }
      return {
        id: item.id,
        ingredientId: item.ingredientId,
        ingredientName: item.ingredient.name,
        ingredientSku: item.ingredient.sku,
        ingredientIllustration: item.ingredient.illustration,
        ingredientSvgMarkup: item.ingredient.svgMarkup,
        canonicalUnit: item.ingredient.canonicalUnit,
        supplierSku: item.supplierSku,
        description: item.description,
        packQuantity: item.packQuantity.toString(),
        packUnit: item.packUnit,
        minOrderPacks: item.minOrderPacks,
        edibleYield: item.edibleYield?.toString() ?? null,
        ingredientDefaultYield: item.ingredient.defaultEdibleYield.toString(),
        isPreferred: item.isPreferred,
        isActive: item.isActive,
        packEditable: !ordered.has(item.id),
        currentPrice: current ? toPriceDto(current) : null,
        unitCost,
        edibleUnitCost,
        priceHistory: item.prices.map(toPriceDto),
      };
    });
    return {
      ...this.supplierDto(row),
      contacts: row.contacts.map((c) => this.contactDto(c)),
      items,
    };
  }

  private companyFields(dto: UpdateSupplierDto) {
    return {
      name: dto.name?.trim(),
      taxId: opt(dto.taxId),
      registrationNumber: opt(dto.registrationNumber),
      address: opt(dto.address),
      website: opt(dto.website),
      bankAccount: opt(dto.bankAccount),
      leadTimeDays: dto.leadTimeDays,
      minimumOrderRsd: dto.minimumOrderRsd,
      notes: opt(dto.notes),
    };
  }

  async create(dto: CreateSupplierDto, actorId: string, req: Request): Promise<SupplierDetailDto> {
    const contacts = dto.contacts ?? [];
    const primaryIndex = Math.max(
      0,
      contacts.findIndex((c) => c.isPrimary),
    );
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.supplier.create({
        data: {
          ...this.companyFields(dto),
          name: dto.name.trim(),
          contacts: {
            create: contacts.map((c, i) => ({
              ...contactFields(c),
              isPrimary: i === primaryIndex,
            })),
          },
        },
      });
      await this.audit.record(
        {
          action: 'supplier.create',
          entityType: 'Supplier',
          entityId: created.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
      return created;
    });
    return this.get(row.id);
  }

  async update(
    id: string,
    dto: UpdateSupplierDto,
    actorId: string,
    req: Request,
  ): Promise<SupplierDetailDto> {
    const before = await this.findSupplier(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.supplier.update({
        where: { id },
        data: { ...this.companyFields(dto), status: dto.status },
      });
      await this.audit.record(
        {
          action: 'supplier.update',
          entityType: 'Supplier',
          entityId: id,
          actorUserId: actorId,
          before,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Deletes a supplier. With history (prices, lots, purchase orders, packaging prices) it is
   * archived instead: hidden from lists and costing, evidence intact (ADR 023).
   */
  async remove(id: string, actorId: string, req: Request): Promise<DeleteResultDto> {
    const supplier = await this.findSupplier(id);
    const [prices, lots, orders, packaging] = await Promise.all([
      this.prisma.supplierPrice.count({ where: { supplierIngredient: { supplierId: id } } }),
      this.prisma.stockLot.count({ where: { supplierId: id } }),
      this.prisma.purchaseOrder.count({ where: { supplierId: id } }),
      this.prisma.packagingPrice.count({ where: { supplierId: id } }),
    ]);
    const archive = prices + lots + orders + packaging > 0;
    await this.prisma.$transaction(async (tx) => {
      if (archive) {
        const now = new Date();
        await tx.supplierIngredient.updateMany({
          where: { supplierId: id, deletedAt: null },
          data: { deletedAt: now, isActive: false, isPreferred: false },
        });
        await tx.supplier.update({ where: { id }, data: { deletedAt: now, status: 'INACTIVE' } });
      } else {
        await tx.supplierIngredient.deleteMany({ where: { supplierId: id } });
        await tx.supplier.delete({ where: { id } });
      }
      await this.audit.record(
        {
          action: archive ? 'supplier.archive' : 'supplier.delete',
          entityType: 'Supplier',
          entityId: id,
          actorUserId: actorId,
          before: { name: supplier.name },
          request: req,
        },
        tx,
      );
    });
    return { outcome: archive ? 'ARCHIVED' : 'DELETED' };
  }

  // ── Contacts ────────────────────────────────────────────────────────────────

  async addContact(
    supplierId: string,
    dto: SupplierContactInputDto,
    actorId: string,
    req: Request,
  ): Promise<SupplierDetailDto> {
    await this.findSupplier(supplierId);
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.supplierContact.count({ where: { supplierId } });
      // The first contact is primary; a new primary replaces the old one.
      const isPrimary = existing === 0 || dto.isPrimary === true;
      if (isPrimary)
        await tx.supplierContact.updateMany({ where: { supplierId }, data: { isPrimary: false } });
      const created = await tx.supplierContact.create({
        data: { supplierId, ...contactFields(dto), isPrimary },
      });
      await this.audit.record(
        {
          action: 'supplier.contact.create',
          entityType: 'SupplierContact',
          entityId: created.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(supplierId);
  }

  async updateContact(
    contactId: string,
    dto: SupplierContactInputDto,
    actorId: string,
    req: Request,
  ): Promise<SupplierDetailDto> {
    const before = await this.prisma.supplierContact.findUnique({ where: { id: contactId } });
    if (!before) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary && !before.isPrimary) {
        await tx.supplierContact.updateMany({
          where: { supplierId: before.supplierId },
          data: { isPrimary: false },
        });
      }
      await tx.supplierContact.update({
        where: { id: contactId },
        // Primary is moved by marking another contact, never left empty by unmarking.
        data: { ...contactFields(dto), isPrimary: before.isPrimary || dto.isPrimary === true },
      });
      await this.audit.record(
        {
          action: 'supplier.contact.update',
          entityType: 'SupplierContact',
          entityId: contactId,
          actorUserId: actorId,
          before,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(before.supplierId);
  }

  async removeContact(contactId: string, actorId: string, req: Request) {
    const contact = await this.prisma.supplierContact.findUnique({ where: { id: contactId } });
    if (!contact) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      await tx.supplierContact.delete({ where: { id: contactId } });
      if (contact.isPrimary) {
        const next = await tx.supplierContact.findFirst({
          where: { supplierId: contact.supplierId },
          orderBy: { createdAt: 'asc' },
        });
        if (next)
          await tx.supplierContact.update({ where: { id: next.id }, data: { isPrimary: true } });
      }
      await this.audit.record(
        {
          action: 'supplier.contact.delete',
          entityType: 'SupplierContact',
          entityId: contactId,
          actorUserId: actorId,
          before: contact,
          request: req,
        },
        tx,
      );
    });
    return this.get(contact.supplierId);
  }

  // ── Offers (ingredient + pack + price per pack + own yield) ─────────────────

  private static checkYield(value: string | null | undefined) {
    if (value === undefined || value === null) return;
    const y = dec(value);
    if (y.lte(0) || y.gt(1)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        edibleYield: ['Iskoristivost mora biti veća od 0 i najviše 1 (npr. 0,85 = 85 %).'],
      });
    }
  }

  private static checkPack(quantity: string | undefined) {
    if (quantity !== undefined && dec(quantity).lte(0)) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        packQuantity: ['Pakovanje mora biti veće od nule.'],
      });
    }
  }

  async addItem(
    supplierId: string,
    dto: CreateSupplierItemDto,
    actorId: string,
    req: Request,
  ): Promise<SupplierDetailDto> {
    const [supplier, ingredient] = await Promise.all([
      this.prisma.supplier.findUnique({ where: { id: supplierId, deletedAt: null } }),
      this.prisma.ingredient.findUnique({ where: { id: dto.ingredientId, deletedAt: null } }),
    ]);
    if (!supplier || !ingredient) throw notFound();
    IngredientsService.assertConvertible(ingredient, dto.packUnit, 'packUnit');
    SuppliersService.checkPack(dto.packQuantity);
    SuppliersService.checkYield(dto.edibleYield);
    await this.prisma.$transaction(async (tx) => {
      if (dto.isPreferred) {
        await tx.supplierIngredient.updateMany({
          where: { ingredientId: ingredient.id, isPreferred: true },
          data: { isPreferred: false },
        });
      }
      const item = await tx.supplierIngredient.create({
        data: {
          supplierId,
          ingredientId: ingredient.id,
          supplierSku: opt(dto.supplierSku),
          description: opt(dto.description),
          packQuantity: dto.packQuantity,
          packUnit: dto.packUnit,
          minOrderPacks: dto.minOrderPacks ?? null,
          edibleYield: dto.edibleYield ?? null,
          isPreferred: dto.isPreferred ?? false,
        },
      });
      if (dto.initialPrice)
        await this.insertPrice(tx, 'supplierPrice', item.id, dto.initialPrice, actorId);
      await this.audit.record(
        {
          action: 'supplier.item.create',
          entityType: 'SupplierIngredient',
          entityId: item.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(supplierId);
  }

  /** Offers that appear on a requisition or purchase order (their pack size is then fixed). */
  private async orderedItemIds(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const [plans, orders] = await Promise.all([
      this.prisma.procurementPlanItem.findMany({
        where: { supplierIngredientId: { in: ids } },
        select: { supplierIngredientId: true },
        distinct: ['supplierIngredientId'],
      }),
      this.prisma.purchaseOrderLine.findMany({
        where: { supplierIngredientId: { in: ids } },
        select: { supplierIngredientId: true },
        distinct: ['supplierIngredientId'],
      }),
    ]);
    return new Set([...plans, ...orders].map((r) => r.supplierIngredientId!));
  }

  private async findItem(itemId: string) {
    const item = await this.prisma.supplierIngredient.findUnique({
      where: { id: itemId, deletedAt: null },
      include: { ingredient: true, _count: { select: { prices: true } } },
    });
    if (!item) throw notFound();
    const ordered = (await this.orderedItemIds([itemId])).has(itemId);
    return { ...item, ordered };
  }

  async updateItem(
    itemId: string,
    dto: UpdateSupplierItemDto,
    actorId: string,
    req: Request,
  ): Promise<SupplierDetailDto> {
    const item = await this.findItem(itemId);
    SuppliersService.checkYield(dto.edibleYield);
    SuppliersService.checkPack(dto.packQuantity);
    const packChanges =
      (dto.packQuantity !== undefined && !dec(dto.packQuantity).eq(item.packQuantity)) ||
      (dto.packUnit !== undefined && dto.packUnit !== item.packUnit);
    if (packChanges) {
      if (item.ordered) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Ova ponuda je već naručivana, pa se pakovanje ne menja. Dodajte novu ponudu sa novim pakovanjem.',
        );
      }
      IngredientsService.assertConvertible(
        item.ingredient,
        dto.packUnit ?? item.packUnit,
        'packUnit',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      if (dto.isPreferred) {
        await tx.supplierIngredient.updateMany({
          where: { ingredientId: item.ingredientId, isPreferred: true, id: { not: itemId } },
          data: { isPreferred: false },
        });
      }
      await tx.supplierIngredient.update({
        where: { id: itemId },
        data: {
          // An inactive offer cannot stay preferred (costing would ignore it anyway).
          isPreferred: dto.isActive === false ? false : dto.isPreferred,
          isActive: dto.isActive,
          supplierSku: opt(dto.supplierSku),
          description: opt(dto.description),
          minOrderPacks: dto.minOrderPacks,
          edibleYield: dto.edibleYield,
          packQuantity: packChanges ? dto.packQuantity : undefined,
          packUnit: packChanges ? dto.packUnit : undefined,
        },
      });
      await this.audit.record(
        {
          action: 'supplier.item.update',
          entityType: 'SupplierIngredient',
          entityId: itemId,
          actorUserId: actorId,
          before: {
            packQuantity: item.packQuantity,
            packUnit: item.packUnit,
            edibleYield: item.edibleYield,
            isPreferred: item.isPreferred,
            isActive: item.isActive,
          },
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.get(item.supplierId);
  }

  /** Removes an offer; once it has prices or orders it is archived (prices are evidence). */
  async removeItem(itemId: string, actorId: string, req: Request): Promise<SupplierDetailDto> {
    const item = await this.findItem(itemId);
    const archive = item._count.prices > 0 || item.ordered;
    await this.prisma.$transaction(async (tx) => {
      if (archive) {
        await tx.supplierIngredient.update({
          where: { id: itemId },
          data: { deletedAt: new Date(), isActive: false, isPreferred: false },
        });
      } else {
        await tx.supplierIngredient.delete({ where: { id: itemId } });
      }
      await this.audit.record(
        {
          action: archive ? 'supplier.item.archive' : 'supplier.item.delete',
          entityType: 'SupplierIngredient',
          entityId: itemId,
          actorUserId: actorId,
          before: { supplierId: item.supplierId, ingredientId: item.ingredientId },
          request: req,
        },
        tx,
      );
    });
    return this.get(item.supplierId);
  }

  async addPrice(
    itemId: string,
    dto: PriceInputDto,
    actorId: string,
    req: Request,
  ): Promise<SupplierDetailDto> {
    const item = await this.findItem(itemId);
    await this.prisma.$transaction(async (tx) => {
      const price = await this.insertPrice(tx, 'supplierPrice', itemId, dto, actorId);
      await this.audit.record(
        {
          action: 'supplier.price.add',
          entityType: 'SupplierPrice',
          entityId: price.id,
          actorUserId: actorId,
          after: { itemId, ...dto },
          request: req,
        },
        tx,
      );
    });
    return this.get(item.supplierId);
  }

  /**
   * Appends a price. The open-ended price (if any) is closed at the new `validFrom`, which must
   * be later than that price's start; history is never rewritten (ADR 007).
   */
  private async insertPrice(
    tx: Prisma.TransactionClient,
    table: TPriceTable,
    ownerId: string,
    dto: PriceInputDto | PackagingPriceInputDto,
    actorId: string,
  ) {
    const validFrom = dto.validFrom ? new Date(dto.validFrom) : new Date();
    const ownerField = table === 'supplierPrice' ? 'supplierIngredientId' : 'packagingSkuId';
    const open =
      table === 'supplierPrice'
        ? await tx.supplierPrice.findFirst({
            where: { supplierIngredientId: ownerId, validTo: null },
          })
        : await tx.packagingPrice.findFirst({ where: { packagingSkuId: ownerId, validTo: null } });
    if (open) {
      if (open.validFrom >= validFrom) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Nova cena mora važiti posle početka trenutne cene. Istorija cena se ne menja.',
        );
      }
      if (table === 'supplierPrice')
        await tx.supplierPrice.update({ where: { id: open.id }, data: { validTo: validFrom } });
      else await tx.packagingPrice.update({ where: { id: open.id }, data: { validTo: validFrom } });
    } else {
      const later =
        table === 'supplierPrice'
          ? await tx.supplierPrice.findFirst({
              where: { supplierIngredientId: ownerId, validFrom: { gte: validFrom } },
            })
          : await tx.packagingPrice.findFirst({
              where: { packagingSkuId: ownerId, validFrom: { gte: validFrom } },
            });
      if (later) {
        throw new AppException(
          'CONFLICT',
          HttpStatus.CONFLICT,
          'Već postoji cena koja počinje posle ovog datuma.',
        );
      }
    }
    const common = {
      vatRatePercent: dto.vatRatePercent,
      validFrom,
      sourceDocument: opt(dto.sourceDocument) ?? null,
      createdById: actorId,
    };
    if (table === 'supplierPrice') {
      return tx.supplierPrice.create({
        data: {
          ...common,
          [ownerField]: ownerId,
          amount: (dto as PriceInputDto).amount,
        } as Prisma.SupplierPriceUncheckedCreateInput,
      });
    }
    const p = dto as PackagingPriceInputDto;
    return tx.packagingPrice.create({
      data: {
        ...common,
        packagingSkuId: ownerId,
        unitAmount: p.unitAmount,
        supplierId: p.supplierId ?? null,
      },
    });
  }

  // ── Packaging ───────────────────────────────────────────────────────────────

  async listPackaging(): Promise<PackagingDto[]> {
    const now = new Date();
    const rows = await this.prisma.packagingSku.findMany({
      include: {
        prices: {
          include: { supplier: { select: { name: true } } },
          orderBy: { validFrom: 'desc' },
        },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    return rows.map((r) => {
      const history = r.prices.map((p) => ({
        id: p.id,
        unitAmount: p.unitAmount.toFixed(4),
        vatRatePercent: p.vatRatePercent.toFixed(2),
        validFrom: p.validFrom.toISOString(),
        validTo: p.validTo?.toISOString() ?? null,
        supplierName: p.supplier?.name ?? null,
        sourceDocument: p.sourceDocument,
      }));
      const currentIndex = r.prices.findIndex((p) => isCurrent(p, now));
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        material: r.material,
        foodContactApproved: r.foodContactApproved,
        isActive: r.isActive,
        currentPrice: currentIndex >= 0 ? history[currentIndex]! : null,
        priceHistory: history,
      };
    });
  }

  private async packagingById(id: string): Promise<PackagingDto> {
    const found = (await this.listPackaging()).find((p) => p.id === id);
    if (!found) throw notFound();
    return found;
  }

  async createPackaging(
    dto: CreatePackagingDto,
    actorId: string,
    req: Request,
  ): Promise<PackagingDto> {
    const exists = await this.prisma.packagingSku.findUnique({ where: { code: dto.code } });
    if (exists) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        code: ['Ambalaža sa ovom šifrom već postoji.'],
      });
    }
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.packagingSku.create({
        data: {
          code: dto.code.trim(),
          name: dto.name.trim(),
          material: opt(dto.material) ?? null,
          foodContactApproved: dto.foodContactApproved ?? false,
        },
      });
      if (dto.initialPrice)
        await this.insertPrice(tx, 'packagingPrice', created.id, dto.initialPrice, actorId);
      await this.audit.record(
        {
          action: 'packaging.create',
          entityType: 'PackagingSku',
          entityId: created.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
      return created;
    });
    return this.packagingById(row.id);
  }

  async updatePackaging(
    id: string,
    dto: UpdatePackagingDto,
    actorId: string,
    req: Request,
  ): Promise<PackagingDto> {
    const before = await this.prisma.packagingSku.findUnique({ where: { id } });
    if (!before) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      await tx.packagingSku.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          material: opt(dto.material),
          foodContactApproved: dto.foodContactApproved,
          isActive: dto.isActive,
        },
      });
      await this.audit.record(
        {
          action: 'packaging.update',
          entityType: 'PackagingSku',
          entityId: id,
          actorUserId: actorId,
          before,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.packagingById(id);
  }

  async addPackagingPrice(
    id: string,
    dto: PackagingPriceInputDto,
    actorId: string,
    req: Request,
  ): Promise<PackagingDto> {
    const sku = await this.prisma.packagingSku.findUnique({ where: { id } });
    if (!sku) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      const price = await this.insertPrice(tx, 'packagingPrice', id, dto, actorId);
      await this.audit.record(
        {
          action: 'packaging.price.add',
          entityType: 'PackagingPrice',
          entityId: price.id,
          actorUserId: actorId,
          after: { packagingSkuId: id, ...dto },
          request: req,
        },
        tx,
      );
    });
    return this.packagingById(id);
  }
}
