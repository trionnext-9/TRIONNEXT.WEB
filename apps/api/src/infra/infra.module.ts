import { Global, Module } from '@nestjs/common';

import { clockProvider } from '../common/clock';

import { PrismaService } from './prisma.service';

@Global()
@Module({ providers: [PrismaService, clockProvider], exports: [PrismaService, clockProvider] })
export class InfraModule {}
