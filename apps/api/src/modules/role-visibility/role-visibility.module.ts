import { Module } from '@nestjs/common';

import { RoleVisibilityController } from './role-visibility.controller';

@Module({ controllers: [RoleVisibilityController] })
export class RoleVisibilityModule {}
