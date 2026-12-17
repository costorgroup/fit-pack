import { Module } from '@nestjs/common';
import {
  AdminAnnouncementsController,
  MyAnnouncementsController,
} from './announcements.controller.js';
import { AnnouncementsService } from './announcements.service.js';

/** Announcements for everyone: maintenance, price changes, news (ADR 035). */
@Module({
  controllers: [MyAnnouncementsController, AdminAnnouncementsController],
  providers: [AnnouncementsService],
  exports: [AnnouncementsService],
})
export class AnnouncementsModule {}
