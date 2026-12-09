import { type INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { ErrorResponseDto } from './common/exceptions/error-response.dto.js';

export const buildOpenApiDocument = (app: INestApplication): OpenAPIObject => {
  const config = new DocumentBuilder()
    .setTitle('FitPack API')
    .setDescription(
      'Meal subscription and delivery platform API. All money values are decimal strings in RSD; ' +
        'timestamps are UTC ISO-8601; business dates are Europe/Belgrade local dates.',
    )
    .setVersion('1')
    .addBearerAuth()
    .addCookieAuth('fp_session')
    .build();
  return SwaggerModule.createDocument(app, config, { extraModels: [ErrorResponseDto] });
};

export const setupOpenApi = (app: INestApplication): void => {
  SwaggerModule.setup('docs', app, () => buildOpenApiDocument(app), {
    jsonDocumentUrl: 'docs/openapi.json',
  });
};
