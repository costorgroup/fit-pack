import { Module } from '@nestjs/common';
import { MenuViewService } from './menu-view.service.js';
import { MenusController } from './menus.controller.js';
import { MenusService } from './menus.service.js';
import { PublicMenuController } from './public-menu.controller.js';

/** Phase 3: kitchen safety matrix, programs, menu cycles and menu display (ADR 008, 009). */
@Module({
  controllers: [MenusController, PublicMenuController],
  providers: [MenusService, MenuViewService],
  exports: [MenuViewService],
})
export class MenusModule {}
