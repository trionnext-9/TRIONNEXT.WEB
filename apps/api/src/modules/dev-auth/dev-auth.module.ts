import { Module } from '@nestjs/common';

import { DevAuthController } from './dev-auth.controller';

@Module({ controllers: [DevAuthController] })
export class DevAuthModule {}
