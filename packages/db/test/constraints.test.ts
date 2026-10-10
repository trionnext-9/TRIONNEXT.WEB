/**
 * Integration test: constraint ระดับ DB (docs/03-data-model.md §4) ทำงานจริงบน PostgreSQL 16
 * ใช้ Testcontainers สร้าง DB ใหม่ทุกครั้ง แล้วรัน migration จริงของ repo
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

import { PrismaClient } from '@prisma/client';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let container: StartedPostgreSqlContainer;
let db: PrismaClient;

const pkgRoot = resolve(__dirname, '..');

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:16-alpine').start();
  const url = container.getConnectionUri();
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: pkgRoot,
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
  db = new PrismaClient({ datasources: { db: { url } } });

  await db.user.create({ data: { id: 'u1', displayName: 'Tester' } });
  await db.sourcePlatform.create({
    data: { id: 'p1', name: 'P', website: 'https://p.example', allowedMethods: [], deliveryMethods: [] },
  });
  await db.eventListing.create({
    data: {
      id: 'l1', slug: 'l1', title: 'L', eventType: 'CONCERT', venueName: 'V', province: 'BKK', description: 'd',
      platformId: 'p1', sourceUrl: 'https://p.example/l1', onSaleAt: new Date(), requestCloseAt: new Date(),
      capacity: 2, confirmedCount: 2, allowedMethods: [],
    },
  });
}, 180_000);

afterAll(async () => {
  await db?.$disconnect();
  await container?.stop();
});

describe('database constraints', () => {
  it('rejects confirmed_count above capacity', async () => {
    await expect(db.eventListing.update({ where: { id: 'l1' }, data: { confirmedCount: 3 } })).rejects.toThrow(
      /listing_capacity_chk/,
    );
  });

  it('rejects preference rank outside 1–4', async () => {
    await db.bookingRequest.create({ data: { id: 'r1', requestNo: 'AG-0001', userId: 'u1', listingId: 'l1' } });
    await expect(
      db.bookingPreference.create({
        data: { requestId: 'r1', rank: 5, quantity: 1, maxPricePerTicketSatang: 100 },
      }),
    ).rejects.toThrow(/pref_rank_chk/);
  });

  it('rejects overlapping rental bookings on the same unit', async () => {
    await db.branch.create({ data: { id: 'b1', name: 'B', address: 'A', openHours: {} } });
    await db.rentalProduct.create({
      data: {
        id: 'rp1', slug: 'cam', name: 'Cam', brand: 'X', type: 'CAMERA', specs: {}, pricing: [],
        extraDaySatang: 1, depositSatang: 1, replacementValueSatang: 1,
      },
    });
    await db.rentalUnit.create({ data: { id: 'ru1', productId: 'rp1', branchId: 'b1', serialNo: 'S1', condition: 'A' } });
    const booking = (id: string, start: string, end: string) =>
      db.order
        .create({
          data: {
            id: `o_${id}`, orderNo: `TN-${id}`, userId: 'u1', type: 'RENTAL', subtotalSatang: 1, totalSatang: 1,
            holdExpiresAt: new Date(),
          },
        })
        .then(() =>
          db.rentalBooking.create({
            data: {
              id, bookingNo: `RT-${id}`, orderId: `o_${id}`, userId: 'u1', unitId: 'ru1', branchId: 'b1',
              startAt: new Date(start), endAt: new Date(end), bufferEndAt: new Date(new Date(end).getTime() + 86_400_000),
              deliveryMethod: 'PICKUP', addons: [], status: 'CONFIRMED',
            },
          }),
        );
    await booking('rb1', '2026-11-01T03:00:00Z', '2026-11-03T03:00:00Z');
    // ทับช่วง buffer 24 ชม. หลังคืน
    await expect(booking('rb2', '2026-11-03T12:00:00Z', '2026-11-04T12:00:00Z')).rejects.toThrow(/rental_no_overlap/);
    // หลัง buffer จองได้
    await expect(booking('rb3', '2026-11-04T03:00:00Z', '2026-11-05T03:00:00Z')).resolves.toBeTruthy();
  });

  it('allows only one active resale listing per ticket', async () => {
    await db.ticket.create({
      data: { id: 't1', requestId: 'r1', ownerId: 'u1', zoneLabel: 'A', faceValueSatang: 100, deliveryMethod: 'TRANSFER' },
    });
    await db.showtime.create({ data: { id: 's1', listingId: 'l1', startsAt: new Date() } });
    const listing = (id: string) =>
      db.resaleListing.create({
        data: {
          id, sellerId: 'u1', listingId: 'l1', showtimeId: 's1', source: 'VIA_TRION', ticketId: 't1', sectionLabel: 'A',
          faceValueSatang: 100, askPriceSatang: 100, sellerFeeSatang: 10, buyerFeeSatang: 5, payoutSatang: 90,
          status: 'LISTED',
        },
      });
    await listing('rs1');
    await expect(listing('rs2')).rejects.toThrow(/Unique constraint failed on the fields: \(`ticket_id`\)/);
  });

  it('keeps audit_logs append-only', async () => {
    await db.auditLog.create({ data: { id: 'a1', actorType: 'SYSTEM', action: 'test', entityType: 'X', entityId: '1' } });
    await expect(db.auditLog.update({ where: { id: 'a1' }, data: { action: 'changed' } })).rejects.toThrow(
      /append-only/,
    );
    await expect(db.auditLog.delete({ where: { id: 'a1' } })).rejects.toThrow(/append-only/);
  });

  it('rejects non-positive ledger amounts', async () => {
    await db.ledgerAccount.create({ data: { id: 'la1', type: 'ESCROW', ownerKey: 'PLATFORM' } });
    await db.ledgerTransaction.create({
      data: { id: 'lt1', kind: 'TEST', referenceType: 'X', referenceId: '1', idempotencyKey: 'k1' },
    });
    await expect(
      db.ledgerEntry.create({ data: { transactionId: 'lt1', accountId: 'la1', direction: 'DEBIT', amountSatang: 0n } }),
    ).rejects.toThrow(/ledger_amount_pos/);
  });

  it('issues document numbers from sequences', async () => {
    const { nextDocumentNo } = await import('../src/document-no.js');
    const at = new Date('2026-10-05T18:00:00Z'); // = 6 ต.ค. 01:00 เวลาไทย
    const a = await nextDocumentNo(db, 'ORDER', at);
    const b = await nextDocumentNo(db, 'ORDER', at);
    expect(a).toBe('TN-2610-000001');
    expect(b).toBe('TN-2610-000002');
    expect(await nextDocumentNo(db, 'PAYOUT', at)).toBe('PO-261006-0001');
  });
});
