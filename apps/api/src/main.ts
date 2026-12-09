import { Logger } from '@nestjs/common';
import { createApp } from './app.factory.js';
import { ConfigValidationError, loadConfig } from './config/env.js';

const bootstrap = async () => {
  const config = loadConfig();
  const app = await createApp(config);
  await app.listen(config.port);
  const logger = new Logger('Bootstrap');
  logger.log(`API listening on ${config.publicUrl} (${config.nodeEnv})`);
  if (config.apiDocsEnabled) logger.log(`OpenAPI docs: ${config.publicUrl}/docs`);
};

bootstrap().catch((error: unknown) => {
  if (error instanceof ConfigValidationError) console.error(error.message);
  else console.error(error);
  process.exit(1);
});
