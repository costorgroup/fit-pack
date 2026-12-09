import { HttpStatus, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../../common/exceptions/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { ALLERGEN_POLICY_VERSION } from './allergen-policy.js';
import { SafetyReassessmentService } from '../subscriptions/safety-reassessment.service.js';
import type { FoodProfileDto, UpdateFoodProfileDto } from './dto/food-profile.dto.js';

export { ALLERGEN_POLICY_VERSION };

/**
 * A customer's allergens (hard safety constraints) and excluded ingredients (preferences) —
 * deliberately separate relations (spec §6.3, §7.2). Only ever read for the signed-in user.
 */
@Injectable()
export class FoodProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly safety: SafetyReassessmentService,
  ) {}

  async get(userId: string): Promise<FoodProfileDto> {
    const [allergens, exclusions, profile] = await Promise.all([
      this.prisma.customerAllergen.findMany({
        where: { userId },
        include: { allergen: true },
        orderBy: { allergen: { sortOrder: 'asc' } },
      }),
      this.prisma.customerExcludedIngredient.findMany({
        where: { userId },
        include: { ingredient: { select: { name: true } } },
        orderBy: { ingredient: { name: 'asc' } },
      }),
      this.prisma.customerProfile.findUnique({ where: { userId } }),
    ]);
    return {
      allergens: allergens.map((a) => ({ code: a.allergen.code, label: a.allergen.label })),
      excludedIngredients: exclusions.map((e) => ({
        ingredientId: e.ingredientId,
        name: e.ingredient.name,
        reason: e.reason,
      })),
      allergenPolicyAcceptedAt: profile?.allergenPolicyAcceptedAt?.toISOString() ?? null,
      allergenPolicyVersion: profile?.allergenPolicyVersion ?? null,
      currentPolicyVersion: ALLERGEN_POLICY_VERSION,
      allergenDeclaration: profile?.allergenDeclaration ?? null,
    };
  }

  async update(userId: string, dto: UpdateFoodProfileDto, req: Request): Promise<FoodProfileDto> {
    const declaration = dto.declaration ?? (dto.allergenCodes.length > 0 ? 'DECLARED' : 'NONE');
    await this.setAllergens(
      userId,
      {
        declaration,
        allergenCodes: dto.allergenCodes,
        acceptAllergenPolicy: dto.acceptAllergenPolicy,
      },
      req,
    );
    return this.setExclusions(userId, dto.excludedIngredients, req);
  }

  /**
   * Allergens (hard constraints) with the customer's explicit declaration. `NONE` must not
   * carry allergens and `DECLARED` must carry at least one; any allergen needs the policy.
   */
  async setAllergens(
    userId: string,
    input: {
      declaration: 'NONE' | 'DECLARED' | 'NEEDS_FOLLOW_UP';
      allergenCodes: string[];
      acceptAllergenPolicy: boolean;
    },
    req: Request,
  ): Promise<FoodProfileDto> {
    const codes = [...new Set(input.allergenCodes)];
    const allergens = await this.prisma.allergen.findMany({
      where: { code: { in: codes }, isActive: true },
    });
    const errors: Record<string, string[]> = {};
    if (allergens.length !== codes.length) errors.allergenCodes = ['Nepoznat alergen.'];
    if (input.declaration === 'DECLARED' && codes.length === 0)
      errors.allergenCodes = ['Izaberite bar jedan alergen.'];
    if (input.declaration === 'NONE' && codes.length > 0)
      errors.declaration = ['Izabrali ste alergene — označite da ih imate.'];
    if (codes.length > 0 && !input.acceptAllergenPolicy) {
      errors.acceptAllergenPolicy = [
        'Potvrdite da ste pročitali pravila o alergenima i unakrsnom kontaktu.',
      ];
    }
    if (Object.keys(errors).length) {
      throw new AppException(
        'VALIDATION_FAILED',
        HttpStatus.UNPROCESSABLE_ENTITY,
        undefined,
        errors,
      );
    }
    const before = await this.get(userId);
    await this.prisma.$transaction(async (tx) => {
      await tx.customerAllergen.deleteMany({ where: { userId } });
      if (allergens.length) {
        await tx.customerAllergen.createMany({
          data: allergens.map((a) => ({ userId, allergenId: a.id })),
        });
      }
      const accepted = input.acceptAllergenPolicy
        ? { allergenPolicyAcceptedAt: new Date(), allergenPolicyVersion: ALLERGEN_POLICY_VERSION }
        : {};
      await tx.customerProfile.upsert({
        where: { userId },
        create: { userId, allergenDeclaration: input.declaration, ...accepted },
        update: { allergenDeclaration: input.declaration, ...accepted },
      });
      // Allergen changes matter for future planning/locks (spec §9.1): always audited.
      await this.audit.record(
        {
          action: 'customer.allergens.update',
          entityType: 'User',
          entityId: userId,
          actorUserId: userId,
          before: {
            declaration: before.allergenDeclaration,
            allergens: before.allergens.map((a) => a.code),
          },
          after: { declaration: input.declaration, allergens: codes },
          request: req,
        },
        tx,
      );
    });
    // Workflow E: future selections are re-checked against the new allergen profile.
    await this.safety.reassess(userId);
    return this.get(userId);
  }

  /** Excluded ingredients (picture tiles or search): preferences, never safety constraints. */
  async setExclusions(
    userId: string,
    exclusions: { ingredientId: string; reason: 'DISLIKE' | 'DIET_CHOICE' | 'OTHER' }[],
    req: Request,
  ): Promise<FoodProfileDto> {
    const ingredientIds = [...new Set(exclusions.map((e) => e.ingredientId))];
    const ingredients = await this.prisma.ingredient.findMany({
      where: { id: { in: ingredientIds }, isActive: true, deletedAt: null },
    });
    if (ingredients.length !== ingredientIds.length) {
      throw new AppException('VALIDATION_FAILED', HttpStatus.UNPROCESSABLE_ENTITY, undefined, {
        excludedIngredients: ['Nepoznata namirnica.'],
      });
    }
    const before = await this.get(userId);
    await this.prisma.$transaction(async (tx) => {
      await tx.customerExcludedIngredient.deleteMany({ where: { userId } });
      const reasons = new Map(exclusions.map((e) => [e.ingredientId, e.reason]));
      if (ingredientIds.length) {
        await tx.customerExcludedIngredient.createMany({
          data: ingredientIds.map((ingredientId) => ({
            userId,
            ingredientId,
            reason: reasons.get(ingredientId)!,
          })),
        });
      }
      await this.audit.record(
        {
          action: 'customer.exclusions.update',
          entityType: 'User',
          entityId: userId,
          actorUserId: userId,
          before: { excluded: before.excludedIngredients.map((e) => e.ingredientId) },
          after: { excluded: ingredientIds },
          request: req,
        },
        tx,
      );
    });
    return this.get(userId);
  }
}
