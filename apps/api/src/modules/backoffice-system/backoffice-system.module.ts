import { Module } from '@nestjs/common';

import { BackofficeSystemController } from './backoffice-system.controller';

@Module({ controllers: [BackofficeSystemController] })
export class BackofficeSystemModule {}
