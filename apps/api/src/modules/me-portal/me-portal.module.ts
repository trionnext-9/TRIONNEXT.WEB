import { Module } from '@nestjs/common';

import { MePortalController } from './me-portal.controller';

@Module({ controllers: [MePortalController] })
export class MePortalModule {}
