import { Module } from '@nestjs/common';

import { BackofficeCustomersController } from './backoffice-customers.controller';

@Module({ controllers: [BackofficeCustomersController] })
export class BackofficeCustomersModule {}
