import { Global, Module } from '@nestjs/common';
import { AdminFeaturesController } from './admin-features.controller.js';
import { FeaturesService } from './features.service.js';
import { PublicFeaturesController } from './public-features.controller.js';

/** Global so any module can check a switch (e.g. auth for account sign-up). */
@Global()
@Module({
  controllers: [AdminFeaturesController, PublicFeaturesController],
  providers: [FeaturesService],
  exports: [FeaturesService],
})
export class FeaturesModule {}
