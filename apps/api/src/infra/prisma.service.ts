import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { prisma, type PrismaClient } from '@trionnext/db';

/** ห่อ Prisma singleton จาก packages/db ให้ inject ได้ */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: PrismaClient = prisma;

  async onModuleDestroy() {
    await this.db.$disconnect();
  }
}
