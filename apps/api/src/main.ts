import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';

import { AppModule, devLoginEnabled } from './app.module';
import { configureApp } from './bootstrap';

async function main() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  configureApp(app);
  app.enableShutdownHooks();
  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen(port);
  console.log(
    `API ready on http://localhost:${port}/v1 · docs /v1/docs${devLoginEnabled() ? ' · dev login ON' : ''}`,
  );
}

void main();
