import { Module } from '@nestjs/common';
import { AdminContentController, PublicContentController } from './content.controller.js';
import { ContentService } from './content.service.js';

/** Phase 7: website pages, legal texts and FAQ (ADR 013). */
@Module({
  controllers: [AdminContentController, PublicContentController],
  providers: [ContentService],
})
export class ContentModule {}
