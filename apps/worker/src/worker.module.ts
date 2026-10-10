import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Logger, Module, type OnApplicationBootstrap } from '@nestjs/common';
import { type Queue } from 'bullmq';

import { clockProvider } from './clock';
import { ListingCloseProcessor, SCHEDULER_QUEUE } from './processors/listing-close.processor';

const redisUrl = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');

@Module({
  imports: [
    BullModule.forRoot({
      connection: { host: redisUrl.hostname, port: Number(redisUrl.port || 6379), maxRetriesPerRequest: null },
    }),
    BullModule.registerQueue({ name: SCHEDULER_QUEUE }),
  ],
  providers: [clockProvider, ListingCloseProcessor],
})
export class WorkerModule implements OnApplicationBootstrap {
  private readonly logger = new Logger('Worker');

  constructor(@InjectQueue(SCHEDULER_QUEUE) private readonly scheduler: Queue) {}

  async onApplicationBootstrap() {
    await this.scheduler.waitUntilReady();
    this.logger.log(`connected to Redis ${redisUrl.host}`);
    await this.scheduler.upsertJobScheduler('listing-close', { every: 60_000 }, { name: 'listing-close' });
    this.logger.log('scheduled: listing-close (every 1 min)');
  }
}
