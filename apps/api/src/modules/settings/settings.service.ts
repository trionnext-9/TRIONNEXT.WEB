import { Inject, Injectable } from '@nestjs/common';
import { type Clock, DEFAULT_SETTINGS, type SettingKey } from '@trionnext/shared';

import { CLOCK } from '../../common/clock';
import { PrismaService } from '../../infra/prisma.service';

type SettingValue<K extends SettingKey> = (typeof DEFAULT_SETTINGS)[K] extends number
  ? number
  : (typeof DEFAULT_SETTINGS)[K] extends boolean
    ? boolean
    : (typeof DEFAULT_SETTINGS)[K];

/** อ่าน System Settings จาก DB (cache 30 วินาที) ถ้าไม่มีใช้ค่าตั้งต้นตาม docs/05 §8 */
@Injectable()
export class SettingsService {
  private cache: { at: number; values: Map<string, unknown> } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
    const now = this.clock.now().getTime();
    if (!this.cache || now - this.cache.at > 30_000) {
      const rows = await this.prisma.db.systemSetting.findMany();
      this.cache = { at: now, values: new Map(rows.map((r) => [r.key, r.value])) };
    }
    return (this.cache.values.get(key) ?? DEFAULT_SETTINGS[key]) as SettingValue<K>;
  }
}
