import { Module } from '@nestjs/common';

import { BackofficeFinanceController } from './backoffice-finance.controller';

@Module({ controllers: [BackofficeFinanceController] })
export class BackofficeFinanceModule {}
