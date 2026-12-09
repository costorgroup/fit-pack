import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { IngredientCategoriesService } from './categories.service.js';
import { CatalogController } from './catalog.controller.js';
import { FoodProfileController } from './food-profile.controller.js';
import { FoodProfileService } from './food-profile.service.js';
import { IngredientsService } from './ingredients.service.js';
import { RecipesService } from './recipes.service.js';
import { SuppliersService } from './suppliers.service.js';

/** Phase 2: ingredients, allergens, nutrition, suppliers/prices, packaging, recipes (ADR 007). */
@Module({
  imports: [SubscriptionsModule],
  controllers: [CatalogController, FoodProfileController],
  providers: [
    IngredientsService,
    SuppliersService,
    RecipesService,
    FoodProfileService,
    IngredientCategoriesService,
  ],
  exports: [FoodProfileService],
})
export class CatalogModule {}
