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
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CurrentPrincipal,
  RequirePermissions,
  StaffOnly,
} from '../../common/auth/auth.decorators.js';
import { type TAuthPrincipal } from '../../common/auth/principal.js';
import { ReasonDto } from '../admin/dto/admin.dto.js';
import {
  AddMenuDayDto,
  AddMenuOptionDto,
  CopyMenuCycleDto,
  CreateMenuCycleDto,
  CreateProgramDto,
  KitchenDto,
  KitchenSafetyDto,
  MenuCycleDetailDto,
  MenuCycleSummaryDto,
  MenuRecipeOptionDto,
  ProgramDto,
  SetAllergenControlDto,
  SetDayAvailabilityDto,
  PublishMenuDto,
  UpdateMenuCycleDto,
  UpdateMenuOptionDto,
  UpdateProgramDto,
  ValidateRecipeDto,
} from './dto/menu.dto.js';
import { MenusService } from './menus.service.js';

const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('admin-menus')
@Controller('admin')
export class MenusController {
  constructor(private readonly menus: MenusService) {}

  // ── Kitchens and safety (ADR 009) ───────────────────────────────────────────

  /** Every staff screen picks a kitchen (dispatcher, driver, kitchen), so any staff may list them. */
  @Get('kitchens')
  @StaffOnly()
  @ApiOperation({ operationId: 'listKitchens' })
  @ApiOkResponse({ type: [KitchenDto] })
  kitchens() {
    return this.menus.kitchens();
  }

  @Get('kitchens/:id/safety')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getKitchenSafety' })
  @ApiOkResponse({ type: KitchenSafetyDto })
  safety(@Param('id', uuid) id: string) {
    return this.menus.kitchenSafety(id);
  }

  @Put('kitchens/:id/allergen-controls')
  @RequirePermissions('allergens.review')
  @ApiOperation({ operationId: 'setKitchenAllergenControl' })
  @ApiOkResponse({ type: KitchenSafetyDto })
  setControl(
    @Param('id', uuid) id: string,
    @Body() dto: SetAllergenControlDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.setAllergenControl(id, dto, p.userId, req);
  }

  @Post('kitchens/:id/recipe-validations')
  @RequirePermissions('allergens.review')
  @ApiOperation({ operationId: 'validateRecipeForKitchen' })
  @ApiOkResponse({ type: KitchenSafetyDto })
  validate(
    @Param('id', uuid) id: string,
    @Body() dto: ValidateRecipeDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.validateRecipe(id, dto, p.userId, req);
  }

  @Post('recipe-validations/:id/revoke')
  @RequirePermissions('allergens.review')
  @HttpCode(200)
  @ApiOperation({ operationId: 'revokeRecipeValidation' })
  @ApiOkResponse({ type: KitchenSafetyDto })
  revoke(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.revokeValidation(id, dto.reason, p.userId, req);
  }

  // ── Programs ────────────────────────────────────────────────────────────────

  @Get('programs')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listPrograms' })
  @ApiOkResponse({ type: [ProgramDto] })
  programs() {
    return this.menus.programs();
  }

  @Post('programs')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'createProgram' })
  @ApiOkResponse({ type: [ProgramDto] })
  createProgram(
    @Body() dto: CreateProgramDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.createProgram(dto, p.userId, req);
  }

  @Patch('programs/:id')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'updateProgram' })
  @ApiOkResponse({ type: [ProgramDto] })
  updateProgram(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateProgramDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.updateProgram(id, dto, p.userId, req);
  }

  // ── Menu cycles ─────────────────────────────────────────────────────────────

  @Get('menus')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listMenuCycles' })
  @ApiOkResponse({ type: [MenuCycleSummaryDto] })
  list() {
    return this.menus.listCycles();
  }

  @Post('menus')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'createMenuCycle' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  create(
    @Body() dto: CreateMenuCycleDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.createCycle(dto, p.userId, req);
  }

  @Patch('menus/:id')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'renameMenuCycle' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  rename(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateMenuCycleDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.updateCycle(id, dto, p.userId, req);
  }

  @Delete('menus/:id')
  @HttpCode(204)
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'deleteMenuCycle', summary: 'Delete a draft menu' })
  async remove(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ): Promise<void> {
    await this.menus.deleteCycle(id, p.userId, req);
  }

  @Post('menus/:id/copy')
  @RequirePermissions('menus.write')
  @ApiOperation({
    operationId: 'copyMenuCycle',
    summary: 'New draft with the same days and meals (current approved recipe versions)',
  })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  copy(
    @Param('id', uuid) id: string,
    @Body() dto: CopyMenuCycleDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.copyCycle(id, dto, p.userId, req);
  }

  @Post('menus/:id/days')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'addMenuDay', summary: 'Append a rotation day (optionally a copy)' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  addDay(
    @Param('id', uuid) id: string,
    @Body() dto: AddMenuDayDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.addDay(id, dto, p.userId, req);
  }

  @Delete('menu-days/:id')
  @RequirePermissions('menus.write')
  @ApiOperation({
    operationId: 'removeMenuDay',
    summary: 'Remove a rotation day (later days move up)',
  })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  removeDay(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.removeDay(id, p.userId, req);
  }

  @Get('menus/:id')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'getMenuCycle' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  get(@Param('id', uuid) id: string) {
    return this.menus.getCycle(id);
  }

  @Get('menu-recipe-options')
  @RequirePermissions('catalog.read')
  @ApiOperation({ operationId: 'listMenuRecipeOptions' })
  @ApiQuery({ name: 'kitchenId', required: true })
  @ApiOkResponse({ type: [MenuRecipeOptionDto] })
  recipeOptions(@Query('kitchenId', uuid) kitchenId: string) {
    return this.menus.recipeOptions(kitchenId);
  }

  @Post('menus/:id/options')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'addMenuOption' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  addOption(
    @Param('id', uuid) id: string,
    @Body() dto: AddMenuOptionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.addOption(id, dto, p.userId, req);
  }

  @Patch('menu-options/:id')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'updateMenuOption' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  updateOption(
    @Param('id', uuid) id: string,
    @Body() dto: UpdateMenuOptionDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.updateOption(id, dto, p.userId, req);
  }

  @Delete('menu-options/:id')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'removeMenuOption' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  removeOption(
    @Param('id', uuid) id: string,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.removeOption(id, p.userId, req);
  }

  @Put('menu-days/:id/availability')
  @RequirePermissions('menus.write')
  @ApiOperation({ operationId: 'setMenuDayAvailability' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  dayAvailability(
    @Param('id', uuid) id: string,
    @Body() dto: SetDayAvailabilityDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.setDayAvailability(id, dto.isAvailable, p.userId, req);
  }

  @Post('menus/:id/publish')
  @RequirePermissions('menus.publish')
  @HttpCode(200)
  @ApiOperation({
    operationId: 'publishMenuCycle',
    summary: 'Publish from a start date; repeats until the end date or a successor',
  })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  publish(
    @Param('id', uuid) id: string,
    @Body() dto: PublishMenuDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.publish(id, dto, p.userId, req);
  }

  @Post('menus/:id/archive')
  @RequirePermissions('menus.publish')
  @HttpCode(200)
  @ApiOperation({ operationId: 'archiveMenuCycle' })
  @ApiOkResponse({ type: MenuCycleDetailDto })
  archive(
    @Param('id', uuid) id: string,
    @Body() dto: ReasonDto,
    @CurrentPrincipal() p: TAuthPrincipal,
    @Req() req: Request,
  ) {
    return this.menus.archive(id, dto.reason, p.userId, req);
  }
}
