import { Inject, Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { prisma } from '@trionnext/db';
import { assertTransition, type Clock, eventListingMachine } from '@trionnext/shared';

import { CLOCK } from '../clock';

export const SCHEDULER_QUEUE = 'scheduler';

/**
 * Job `listing-close` (docs/02-architecture.md §6): ทุก 1 นาที ปิดรับคำขอของงานที่ถึง requestCloseAt
 * รวมงานประกาศล่วงหน้า (COMING_SOON) ที่ยังไม่ได้เปิดรับจนเลยเวลา — เปิดรับทีหลังไม่ได้แล้ว
 * เปลี่ยนสถานะผ่าน state machine + เขียน OutboxEvent ใน transaction เดียวกัน
 */
@Processor(SCHEDULER_QUEUE)
export class ListingCloseProcessor extends WorkerHost {
  private readonly logger = new Logger(ListingCloseProcessor.name);

  constructor(@Inject(CLOCK) private readonly clock: Clock) {
    super();
  }

  async process(): Promise<{ closed: number }> {
    const now = this.clock.now();
    const due = await prisma.eventListing.findMany({
      where: {
        status: { in: ['COMING_SOON', 'OPEN', 'FULL'] },
        requestCloseAt: { lte: now },
        deletedAt: null,
      },
      select: { id: true, status: true, version: true },
    });
    let closed = 0;
    for (const l of due) {
      assertTransition(eventListingMachine, l.status, 'CLOSED');
      await prisma.$transaction(async (tx) => {
        // optimistic lock กันชนกับ admin ที่แก้งานพร้อมกัน
        const res = await tx.eventListing.updateMany({
          where: { id: l.id, version: l.version, status: l.status },
          data: { status: 'CLOSED', version: { increment: 1 } },
        });
        if (res.count === 0) return;
        await tx.outboxEvent.create({
          data: { type: 'listing.closed', aggregateId: l.id, payload: { listingId: l.id, closedAt: now.toISOString() } },
        });
        closed++;
      });
    }
    if (closed > 0) this.logger.log(`closed ${closed} listing(s) at requestCloseAt`);
    return { closed };
  }
}
