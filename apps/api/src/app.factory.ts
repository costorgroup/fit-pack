import 'reflect-metadata';
import { resolve } from 'node:path';
import { PERSON_HEADER } from './common/auth/auth.decorators.js';
import { type INestApplication, type ModuleMetadata, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { CLIENT_HEADER } from './common/http/client-context.js';
import { createOriginCheck } from './common/http/origin-check.js';
import { requestIdMiddleware } from './common/request-id/request-id.js';
import { createValidationPipe } from './common/validation/validation.pipe.js';
import { type TAppConfig } from './config/env.js';
import { MEAL_PHOTO_ROUTE } from './modules/catalog/photo.js';
import { setupOpenApi } from './openapi.js';

/** Applies HTTP-level configuration shared by the server, tests and the OpenAPI exporter. */
export const configureApp = (app: INestApplication, config: TAppConfig): void => {
  const express = app as NestExpressApplication;
  express.disable('x-powered-by');
  express.set('trust proxy', 1);
  express.set('fp.authRateLimit', config.authRateLimitPerMinute);
  app.use(requestIdMiddleware);
  app.use(helmet());
  // Meal photos (ADR 039): public files, shown by the sites and apps on other origins.
  express.useStaticAssets(resolve(import.meta.dirname, '../assets/meals'), {
    prefix: MEAL_PHOTO_ROUTE,
    index: false,
    maxAge: '7d',
    setHeaders: (res: { setHeader: (name: string, value: string) => void }) =>
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  });
  app.use(cookieParser());
  app.enableCors({
    origin: config.corsAllowedOrigins,
    credentials: true,
    allowedHeaders: [
      'content-type',
      'authorization',
      CLIENT_HEADER,
      'x-request-id',
      'idempotency-key',
      PERSON_HEADER,
    ],
    exposedHeaders: ['x-request-id'],
  });
  app.use(createOriginCheck(config.corsAllowedOrigins));
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(createValidationPipe());
  app.enableShutdownHooks();
  if (config.apiDocsEnabled) setupOpenApi(app);
};

export const createApp = async (
  config: TAppConfig,
  options: { logger?: false; extraImports?: ModuleMetadata['imports'] } = {},
): Promise<INestApplication> => {
  const root = AppModule.forRoot(config);
  if (options.extraImports) root.imports = [...(root.imports ?? []), ...options.extraImports];
  const app = await NestFactory.create<NestExpressApplication>(root, {
    // Payment webhooks verify signatures over the exact bytes received.
    rawBody: true,
    bufferLogs: options.logger !== false,
    ...(options.logger === false ? { logger: false } : {}),
  });
  configureApp(app, config);
  return app;
};
