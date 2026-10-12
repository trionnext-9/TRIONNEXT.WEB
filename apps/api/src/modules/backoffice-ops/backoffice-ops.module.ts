import { Module } from '@nestjs/common';

import { BackofficeOpsController } from './backoffice-ops.controller';

@Module({ controllers: [BackofficeOpsController] })
export class BackofficeOpsModule {}
