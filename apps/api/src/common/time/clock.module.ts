import { Global, Module } from '@nestjs/common';
import { Clock } from './clock.js';

/** One clock for the whole application (tests set it once for every module). */
@Global()
@Module({ providers: [Clock], exports: [Clock] })
export class ClockModule {}
