import { Global, Module } from '@nestjs/common';

import { AuditService } from '../common/audit';
import { clockProvider } from '../common/clock';

import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService, clockProvider, AuditService],
  exports: [PrismaService, clockProvider, AuditService],
})
export class InfraModule {}
