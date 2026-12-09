import { Module } from '@nestjs/common';
import { PublicBrandController } from './public-brand.controller.js';
import { ThemeSettingsService } from './theme-settings.service.js';

@Module({ controllers: [PublicBrandController], providers: [ThemeSettingsService] })
export class ThemeSettingsModule {}
