import { randomUUID } from 'node:crypto';

import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { ZodValidationPipe } from 'nestjs-zod';

import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { InfraModule } from './infra/infra.module';
import { AccountModule } from './modules/account/account.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { BackofficeCustomersModule } from './modules/backoffice-customers/backoffice-customers.module';
import { BackofficeFinanceModule } from './modules/backoffice-finance/backoffice-finance.module';
import { BackofficeOpsModule } from './modules/backoffice-ops/backoffice-ops.module';
import { BackofficeSystemModule } from './modules/backoffice-system/backoffice-system.module';
import { AgentModule } from './modules/agent/agent.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { DevAuthModule } from './modules/dev-auth/dev-auth.module';
import { HealthModule } from './modules/health/health.module';
import { MePortalModule } from './modules/me-portal/me-portal.module';
import { RoleVisibilityModule } from './modules/role-visibility/role-visibility.module';
import { SettingsModule } from './modules/settings/settings.module';

export const devLoginEnabled = () =>
  process.env.NODE_ENV !== 'production' && process.env.DEV_LOGIN_ENABLED === 'true';

const devModules = (): DynamicModule[] => (devLoginEnabled() ? [{ module: DevAuthModule }] : []);

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
        genReqId: (req, res) => {
          const incoming = req.headers['x-request-id'];
          const id =
            typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming)
              ? incoming
              : `req_${randomUUID()}`;
          res.setHeader('x-request-id', id);
          return id;
        },
        // ห้าม log password, token, เลขบัตรประชาชน, เลขบัญชี, credential (CLAUDE.md §2)
        redact: {
          paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
            '*.password',
            '*.secret',
            '*.login',
            '*.accessToken',
            '*.refreshToken',
            '*.nationalId',
            '*.accountNumber',
            '*.cardToken',
          ],
          censor: '[REDACTED]',
        },
        transport:
          process.env.NODE_ENV === 'production'
            ? undefined
            : { target: 'pino-pretty', options: { singleLine: true } },
        autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
      },
    }),
    InfraModule,
    SettingsModule,
    HealthModule,
    CatalogModule,
    AgentModule,
    CheckoutModule,
    AccountModule,
    AdminModule,
    AuthModule,
    MePortalModule,
    BackofficeOpsModule,
    BackofficeCustomersModule,
    BackofficeFinanceModule,
    BackofficeSystemModule,
    RoleVisibilityModule,
    ...devModules(),
  ],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
