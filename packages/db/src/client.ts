import { Prisma, PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { __trionPrisma?: PrismaClient };

/** Prisma client singleton (กัน hot-reload สร้าง connection ซ้ำ) */
export const prisma: PrismaClient =
  globalForPrisma.__trionPrisma ??
  new PrismaClient({ log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'] });

if (process.env.NODE_ENV !== 'production') globalForPrisma.__trionPrisma = prisma;

export type Tx = Prisma.TransactionClient;

export function withTransaction<T>(
  fn: (tx: Tx) => Promise<T>,
  opts: { isolationLevel?: Prisma.TransactionIsolationLevel; timeoutMs?: number } = {},
): Promise<T> {
  return prisma.$transaction(fn, {
    isolationLevel: opts.isolationLevel ?? Prisma.TransactionIsolationLevel.ReadCommitted,
    timeout: opts.timeoutMs ?? 10_000,
  });
}
