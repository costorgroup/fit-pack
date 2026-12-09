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
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentPrincipal, RequirePermissions } from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { PrismaService } from '../../database/prisma.service.js';
import { ReasonDto } from '../admin/dto/admin.dto.js';
import { IngredientCategoriesService } from './categories.service.js';
import {
  AllergenDto,
  CreateIngredientDto,
  DeleteIngredientCategoryQueryDto,
  IngredientCategoryDto,
  IngredientDeleteResultDto,
  IngredientDetailDto,
  IngredientOptionDto,
  IngredientPageDto,
  IngredientQueryDto,
  NutrientDefinitionDto,
  SaveIngredientCategoryDto,
  SetIngredientAllergensDto,
  SetIngredientNutritionDto,
  UpdateIngredientDto,
} from './dto/ingredient.dto.js';
import {
  ApproveVersionDto,
  CreateRecipeDto,
  RecipeAnalysisDto,
  RecipeDetailDto,
  RecipePageDto,
  RecipeQueryDto,
  RecipeVersionDto,
  SaveDraftDto,
  SubRecipeOptionDto,
  UpdateRecipeDto,
} from './dto/recipe.dto.js';
import {
  CreatePackagingDto,
  CreateSupplierDto,
  CreateSupplierItemDto,
  DeleteResultDto,
  PackagingDto,
  PackagingPriceInputDto,
  PriceInputDto,
  SupplierContactInputDto,
  SupplierDetailDto,
  SupplierDto,
  UpdatePackagingDto,
  UpdateSupplierDto,
  UpdateSupplierItemDto,
} from './dto/supplier.dto.js';
import { IngredientsService } from './ingredients.service.js';
import { RecipesService } from './recipes.service.js';
import { SuppliersService } from './suppliers.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-catalog')
@Controller('admin')
export class CatalogController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingredients: IngredientsService,
    private readonly suppliers: SuppliersService,
    private readonly recipes: RecipesService,
    private readonly categories: IngredientCategoriesService,
  ) {}

  // ── Reference data ──────────────────────────────────────────────────────────

  @Get('allergens')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listAdminAllergens' })
  @ApiOkResponse({ type: [AllergenDto] })
  async allergens(): Promise<AllergenDto[]> {
    const rows = await this.prisma.allergen.findMany({
      include: { _count: { select: { ingredients: true } } },
      orderBy: { sortOrder: 'asc' },
    });
    return rows.map((a) => ({
      code: a.code,
      label: a.label,
      description: a.description,
      regulatoryRef: a.regulatoryRef,
      ingredientCount: a._count.ingredients,
    }));
  }

  @Get('nutrients')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listNutrientDefinitions' })
  @ApiOkResponse({ type: [NutrientDefinitionDto] })
  async nutrients(): Promise<NutrientDefinitionDto[]> {
    const rows = await this.prisma.nutrientDefinition.findMany({ orderBy: { sortOrder: 'asc' } });
    return rows.map(({ code, label, unit, decimals }) => ({ code, label, unit, decimals }));
  }

  // ── Ingredients ─────────────────────────────────────────────────────────────

  @Get('ingredients')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listIngredients' })
  @ApiOkResponse({ type: IngredientPageDto })
  listIngredients(@Query() query: IngredientQueryDto): Promise<IngredientPageDto> {
    return this.ingredients.list(query);
  }

  @Get('ingredient-options')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listIngredientOptions', summary: 'Active ingredients for pickers' })
  @ApiOkResponse({ type: [IngredientOptionDto] })
  async ingredientOptions(): Promise<IngredientOptionDto[]> {
    const rows = await this.prisma.ingredient.findMany({
      where: { isActive: true, deletedAt: null },
      include: { category: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      sku: r.sku,
      canonicalUnit: r.canonicalUnit,
      hasDensity: !!r.densityGPerMl,
      hasPieceWeight: !!r.pieceWeightG,
      categoryName: r.category.name,
      illustration: r.illustration,
      svgMarkup: r.svgMarkup,
    }));
  }

  // ── Ingredient categories (ADR 023) ─────────────────────────────────────────

  @Get('ingredient-categories')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listIngredientCategories' })
  @ApiOkResponse({ type: [IngredientCategoryDto] })
  listCategories(): Promise<IngredientCategoryDto[]> {
    return this.categories.list();
  }

  @Post('ingredient-categories')
  @RequirePermissions('ingredients.write')
  @ApiOperation({ operationId: 'createIngredientCategory' })
  @ApiCreatedResponse({ type: IngredientCategoryDto })
  createCategory(
    @Body() dto: SaveIngredientCategoryDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<IngredientCategoryDto> {
    return this.categories.create(dto, p.userId, req);
  }

  @Patch('ingredient-categories/:id')
  @RequirePermissions('ingredients.write')
  @ApiOperation({ operationId: 'updateIngredientCategory' })
  @ApiOkResponse({ type: IngredientCategoryDto })
  updateCategory(
    @Param('id', uuid) id: string,
    @Body() dto: SaveIngredientCategoryDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<IngredientCategoryDto> {
    return this.categories.update(id, dto, p.userId, req);
  }

  @Delete('ingredient-categories/:id')
  @HttpCode(204)
  @RequirePermissions('ingredients.write')
  @ApiOperation({
    operationId: 'deleteIngredientCategory',
    summary: 'Delete; its ingredients move to `moveToId` first',
  })
  async deleteCategory(
    @Param('id', uuid) id: string,
    @Query() query: DeleteIngredientCategoryQueryDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<void> {
    await this.categories.remove(id, query.moveToId, p.userId, req);
  }

  @Post('ingredients')
  @RequirePermissions('ingredients.write')
  @ApiOperation({ operationId: 'createIngredient' })
  @ApiCreatedResponse({ type: IngredientDetailDto })
  createIngredient(
    @Body() dto: CreateIngredientDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.ingredients.create(dto, p.userId, req);
  }

  @Get('ingredients/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getIngredient' })
  @ApiOkResponse({ type: IngredientDetailDto })
  getIngredient(@Param('id', uuid) id: string): Promise<IngredientDetailDto> {
    return this.ingredients.get(id);
  }

  @Patch('ingredients/:id')
  @RequirePermissions('ingredients.write')
  @ApiOperation({ operationId: 'updateIngredient' })
  @ApiOkResponse({ type: IngredientDetailDto })
  updateIngredient(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateIngredientDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.ingredients.update(id, dto, p.userId, req);
  }

  @Delete('ingredients/:id')
  @RequirePermissions('ingredients.write')
  @ApiOperation({
    operationId: 'deleteIngredient',
    summary: 'Delete, or archive when history references it; refused while recipes use it',
  })
  @ApiOkResponse({ type: IngredientDeleteResultDto })
  deleteIngredient(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<IngredientDeleteResultDto> {
    return this.ingredients.remove(id, p.userId, req);
  }

  @Put('ingredients/:id/allergens')
  @RequirePermissions('ingredients.write', 'allergens.review')
  @ApiOperation({ operationId: 'setIngredientAllergens' })
  @ApiOkResponse({ type: IngredientDetailDto })
  setAllergens(
    @Param('id', uuid) id: string,
    @Body() dto: SetIngredientAllergensDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.ingredients.setAllergens(id, dto, p.userId, req);
  }

  @Post('ingredients/:id/nutrition')
  @RequirePermissions('ingredients.write')
  @ApiOperation({ operationId: 'setIngredientNutrition' })
  @ApiCreatedResponse({ type: IngredientDetailDto })
  setNutrition(
    @Param('id', uuid) id: string,
    @Body() dto: SetIngredientNutritionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.ingredients.setNutrition(id, dto, p.userId, req);
  }

  // ── Suppliers and prices ────────────────────────────────────────────────────

  @Get('suppliers')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listSuppliers' })
  @ApiOkResponse({ type: [SupplierDto] })
  listSuppliers(): Promise<SupplierDto[]> {
    return this.suppliers.list();
  }

  @Post('suppliers')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'createSupplier' })
  @ApiCreatedResponse({ type: SupplierDetailDto })
  createSupplier(
    @Body() dto: CreateSupplierDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.create(dto, p.userId, req);
  }

  @Get('suppliers/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getSupplier' })
  @ApiOkResponse({ type: SupplierDetailDto })
  getSupplier(@Param('id', uuid) id: string): Promise<SupplierDetailDto> {
    return this.suppliers.get(id);
  }

  @Patch('suppliers/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'updateSupplier' })
  @ApiOkResponse({ type: SupplierDetailDto })
  updateSupplier(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateSupplierDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.update(id, dto, p.userId, req);
  }

  @Delete('suppliers/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({
    operationId: 'deleteSupplier',
    summary: 'Delete, or archive when prices, lots or orders reference it',
  })
  @ApiOkResponse({ type: DeleteResultDto })
  deleteSupplier(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<DeleteResultDto> {
    return this.suppliers.remove(id, p.userId, req);
  }

  @Post('suppliers/:id/contacts')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'createSupplierContact' })
  @ApiCreatedResponse({ type: SupplierDetailDto })
  addContact(
    @Param('id', uuid) id: string,
    @Body() dto: SupplierContactInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.addContact(id, dto, p.userId, req);
  }

  @Patch('supplier-contacts/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'updateSupplierContact' })
  @ApiOkResponse({ type: SupplierDetailDto })
  updateContact(
    @Param('id', uuid) id: string,
    @Body() dto: SupplierContactInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.updateContact(id, dto, p.userId, req);
  }

  @Delete('supplier-contacts/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'deleteSupplierContact' })
  @ApiOkResponse({ type: SupplierDetailDto })
  deleteContact(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.removeContact(id, p.userId, req);
  }

  @Post('suppliers/:id/items')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'createSupplierItem' })
  @ApiCreatedResponse({ type: SupplierDetailDto })
  addItem(
    @Param('id', uuid) id: string,
    @Body() dto: CreateSupplierItemDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.addItem(id, dto, p.userId, req);
  }

  @Patch('supplier-items/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'updateSupplierItem' })
  @ApiOkResponse({ type: SupplierDetailDto })
  updateItem(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateSupplierItemDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.updateItem(id, dto, p.userId, req);
  }

  @Delete('supplier-items/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({
    operationId: 'deleteSupplierItem',
    summary: 'Delete an offer (archived once it has prices or orders)',
  })
  @ApiOkResponse({ type: SupplierDetailDto })
  deleteItem(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.removeItem(id, p.userId, req);
  }

  @Post('supplier-items/:id/prices')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'addSupplierPrice' })
  @ApiCreatedResponse({ type: SupplierDetailDto })
  addPrice(
    @Param('id', uuid) id: string,
    @Body() dto: PriceInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.addPrice(id, dto, p.userId, req);
  }

  @Get('packaging')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listPackaging' })
  @ApiOkResponse({ type: [PackagingDto] })
  listPackaging(): Promise<PackagingDto[]> {
    return this.suppliers.listPackaging();
  }

  @Post('packaging')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'createPackaging' })
  @ApiCreatedResponse({ type: PackagingDto })
  createPackaging(
    @Body() dto: CreatePackagingDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.createPackaging(dto, p.userId, req);
  }

  @Patch('packaging/:id')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'updatePackaging' })
  @ApiOkResponse({ type: PackagingDto })
  updatePackaging(
    @Param('id', uuid) id: string,
    @Body() dto: UpdatePackagingDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.updatePackaging(id, dto, p.userId, req);
  }

  @Post('packaging/:id/prices')
  @RequirePermissions('suppliers.write')
  @ApiOperation({ operationId: 'addPackagingPrice' })
  @ApiCreatedResponse({ type: PackagingDto })
  addPackagingPrice(
    @Param('id', uuid) id: string,
    @Body() dto: PackagingPriceInputDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.suppliers.addPackagingPrice(id, dto, p.userId, req);
  }

  // ── Recipes ─────────────────────────────────────────────────────────────────

  @Get('recipes')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listRecipes' })
  @ApiOkResponse({ type: RecipePageDto })
  listRecipes(@Query() query: RecipeQueryDto): Promise<RecipePageDto> {
    return this.recipes.list(query);
  }

  @Post('recipes')
  @RequirePermissions('recipes.write')
  @ApiOperation({ operationId: 'createRecipe' })
  @ApiCreatedResponse({ type: RecipeDetailDto })
  createRecipe(
    @Body() dto: CreateRecipeDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.create(dto, p.userId, req);
  }

  @Get('recipes/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getRecipe' })
  @ApiOkResponse({ type: RecipeDetailDto })
  getRecipe(@Param('id', uuid) id: string): Promise<RecipeDetailDto> {
    return this.recipes.get(id);
  }

  @Patch('recipes/:id')
  @RequirePermissions('recipes.write')
  @ApiOperation({ operationId: 'updateRecipe', summary: 'Name, meal type, description, picture' })
  @ApiOkResponse({ type: RecipeDetailDto })
  updateRecipe(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateRecipeDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<RecipeDetailDto> {
    return this.recipes.update(id, dto, p.userId, req);
  }

  @Delete('recipes/:id')
  @HttpCode(204)
  @RequirePermissions('recipes.write')
  @ApiOperation({
    operationId: 'deleteRecipe',
    summary: 'Delete a recipe that only has drafts (anything submitted is retired instead)',
  })
  async deleteRecipe(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<void> {
    await this.recipes.remove(id, p.userId, req);
  }

  @Delete('recipe-versions/:id')
  @RequirePermissions('recipes.write')
  @ApiOperation({
    operationId: 'discardRecipeDraft',
    summary: 'Discard a draft version when the recipe has other versions',
  })
  @ApiOkResponse({ type: RecipeDetailDto })
  discardDraft(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<RecipeDetailDto> {
    return this.recipes.discardDraft(id, p.userId, req);
  }

  @Post('recipes/:id/versions')
  @RequirePermissions('recipes.write')
  @ApiOperation({
    operationId: 'createRecipeVersion',
    summary: 'New draft copied from the latest version',
  })
  @ApiCreatedResponse({ type: RecipeVersionDto })
  newVersion(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.newVersion(id, p.userId, req);
  }

  @Get('sub-recipe-options')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listSubRecipeOptions' })
  @ApiOkResponse({ type: [SubRecipeOptionDto] })
  subRecipeOptions(): Promise<SubRecipeOptionDto[]> {
    return this.recipes.subRecipeOptions();
  }

  @Get('recipe-versions/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getRecipeVersion' })
  @ApiOkResponse({ type: RecipeVersionDto })
  getVersion(@Param('id', uuid) id: string): Promise<RecipeVersionDto> {
    return this.recipes.getVersion(id);
  }

  @Put('recipe-versions/:id')
  @RequirePermissions('recipes.write')
  @ApiOperation({ operationId: 'saveRecipeDraft' })
  @ApiOkResponse({ type: RecipeVersionDto })
  saveDraft(
    @Param('id', uuid) id: string,
    @Body() dto: SaveDraftDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.saveDraft(id, dto, p.userId, req);
  }

  @Post('recipe-versions/:id/submit')
  @HttpCode(200)
  @RequirePermissions('recipes.write')
  @ApiOperation({ operationId: 'submitRecipeVersion' })
  @ApiOkResponse({ type: RecipeVersionDto })
  submit(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.submit(id, p.userId, req);
  }

  @Post('recipe-versions/:id/return')
  @HttpCode(200)
  @RequirePermissions('recipes.approve')
  @ApiOperation({ operationId: 'returnRecipeVersion', summary: 'Send back to draft with a reason' })
  @ApiOkResponse({ type: RecipeVersionDto })
  returnToDraft(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.returnToDraft(id, dto.reason, p.userId, req);
  }

  @Post('recipe-versions/:id/approve')
  @HttpCode(200)
  @RequirePermissions('recipes.approve', 'allergens.review')
  @ApiOperation({ operationId: 'approveRecipeVersion' })
  @ApiOkResponse({ type: RecipeVersionDto })
  approve(
    @Param('id', uuid) id: string,
    @Body() dto: ApproveVersionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.approve(id, dto, p.userId, req);
  }

  @Post('recipe-versions/:id/retire')
  @HttpCode(200)
  @RequirePermissions('recipes.approve')
  @ApiOperation({ operationId: 'retireRecipeVersion' })
  @ApiOkResponse({ type: RecipeVersionDto })
  retire(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.recipes.retire(id, dto.reason, p.userId, req);
  }

  @Get('recipe-versions/:id/analysis')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getRecipeAnalysis', summary: 'Live cost, nutrition and allergens' })
  @ApiQuery({ name: 'asOf', required: false, description: 'ISO date-time; defaults to now' })
  @ApiOkResponse({ type: RecipeAnalysisDto })
  analysis(
    @Param('id', uuid) id: string,
    @Query('asOf') asOf?: string,
  ): Promise<RecipeAnalysisDto> {
    return this.recipes.analysis(id, asOf && !Number.isNaN(Date.parse(asOf)) ? asOf : undefined);
  }
}
