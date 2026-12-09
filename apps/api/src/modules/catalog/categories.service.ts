import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { IngredientCategoryDto, SaveIngredientCategoryDto } from './dto/ingredient.dto.js';

const invalid = (field: string, message: string) =>
  new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
    [field]: [message],
  });

/** Staff-managed ingredient categories (ADR 023). Internal organisation, not customer-facing. */
@Injectable()
export class IngredientCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<IngredientCategoryDto[]> {
    const rows = await this.prisma.ingredientCategory.findMany({
      include: { _count: { select: { ingredients: { where: { deletedAt: null } } } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      sortOrder: c.sortOrder,
      ingredientCount: c._count.ingredients,
    }));
  }

  private async one(id: string) {
    const found = (await this.list()).find((c) => c.id === id);
    if (!found) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    return found;
  }

  private async assertUniqueName(name: string, id?: string) {
    const clash = await this.prisma.ingredientCategory.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, ...(id ? { NOT: { id } } : {}) },
    });
    if (clash) throw invalid('name', 'Kategorija sa ovim nazivom već postoji.');
  }

  async create(dto: SaveIngredientCategoryDto, actorId: string, req: Request) {
    const name = dto.name.trim();
    await this.assertUniqueName(name);
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ingredientCategory.create({
        data: {
          name,
          description: dto.description?.trim() || null,
          sortOrder: dto.sortOrder ?? 100,
        },
      });
      await this.audit.record(
        {
          action: 'ingredient_category.create',
          entityType: 'IngredientCategory',
          entityId: created.id,
          actorUserId: actorId,
          after: dto,
          request: req,
        },
        tx,
      );
      return created;
    });
    return this.one(row.id);
  }

  async update(id: string, dto: SaveIngredientCategoryDto, actorId: string, req: Request) {
    const before = await this.prisma.ingredientCategory.findUnique({ where: { id } });
    if (!before) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const name = dto.name.trim();
    await this.assertUniqueName(name, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.ingredientCategory.update({
        where: { id },
        data: {
          name,
          description: dto.description === undefined ? undefined : dto.description?.trim() || null,
          sortOrder: dto.sortOrder,
        },
      });
      await this.audit.record(
        {
          action: 'ingredient_category.update',
          entityType: 'IngredientCategory',
          entityId: id,
          actorUserId: actorId,
          before,
          after: dto,
          request: req,
        },
        tx,
      );
    });
    return this.one(id);
  }

  /**
   * Deletes a category. Its ingredients (deleted ones included, they still need a category)
   * must move to `moveToId` in the same transaction; without a target only an empty category
   * can be deleted.
   */
  async remove(id: string, moveToId: string | undefined, actorId: string, req: Request) {
    const category = await this.prisma.ingredientCategory.findUnique({
      where: { id },
      include: { _count: { select: { ingredients: true } } },
    });
    if (!category) throw new AppException('NOT_FOUND', HttpStatus.NOT_FOUND);
    const count = category._count.ingredients;
    if (count > 0) {
      if (!moveToId)
        throw invalid(
          'moveToId',
          'Izaberite kategoriju u koju prelaze namirnice iz ove kategorije.',
        );
      if (moveToId === id) throw invalid('moveToId', 'Izaberite drugu kategoriju.');
      const target = await this.prisma.ingredientCategory.findUnique({ where: { id: moveToId } });
      if (!target) throw invalid('moveToId', 'Nepoznata kategorija.');
    }
    await this.prisma.$transaction(async (tx) => {
      if (count > 0) {
        await tx.ingredient.updateMany({
          where: { categoryId: id },
          data: { categoryId: moveToId },
        });
      }
      await tx.ingredientCategory.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'ingredient_category.delete',
          entityType: 'IngredientCategory',
          entityId: id,
          actorUserId: actorId,
          before: { name: category.name, ingredientCount: count },
          after: count > 0 ? { movedTo: moveToId } : undefined,
          request: req,
        },
        tx,
      );
    });
  }
}
