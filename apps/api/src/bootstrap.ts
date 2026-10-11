import { type INestApplication, RequestMethod } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { cleanupOpenApiDoc } from 'nestjs-zod';

/** ตั้งค่าที่ใช้ร่วมกันระหว่าง main.ts และ integration test */
export function configureApp(
  app: INestApplication,
  opts: { swagger?: boolean; logger?: boolean } = {},
) {
  if (opts.logger !== false) app.useLogger(app.get(Logger));
  app.setGlobalPrefix('v1', {
    exclude: [
      { path: 'health/live', method: RequestMethod.GET },
      { path: 'health/ready', method: RequestMethod.GET },
    ],
  });
  app.enableCors({
    // origin เท่านั้น (ADMIN_URL อาจมี path เช่น /admin เมื่อหลังบ้านอยู่โดเมนเดียวกับหน้าเว็บ)
    origin: [
      ...new Set(
        [
          process.env.WEB_URL ?? 'http://localhost:3000',
          process.env.ADMIN_URL ?? 'http://localhost:3001',
        ].map((u) => new URL(u).origin),
      ),
    ],
    credentials: true,
  });
  if (opts.swagger !== false) {
    const config = new DocumentBuilder()
      .setTitle('Trion Next API')
      .setDescription('Booking Agent · Resale · Rental — docs/04-api-spec.md')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('v1/docs', app, cleanupOpenApiDoc(document));
  }
  return app;
}
