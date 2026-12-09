import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { StaffService } from './staff.service.js';

@Module({ controllers: [AdminController], providers: [StaffService] })
export class AdminModule {}
