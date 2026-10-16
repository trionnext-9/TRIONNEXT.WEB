'use client';

import { Button } from '@trionnext/ui';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@trionnext/ui/client';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';

import { Link } from '@/i18n/navigation';

/**
 * ปุ่ม "ฝากกดบัตรงานนี้" บนหน้างาน — กดแล้วขึ้น popup อธิบายการเรียงเงื่อนไข 1–4 ก่อนไปฟอร์ม `/agent/new`
 * (ผู้ใช้ขอ 2026-10-14: ย้ายข้อความ builder.intro จากหัวฟอร์มมาเป็น popup)
 */
export function RequestCta({ slug }: { slug: string }) {
  const t = useTranslations('event');
  const tb = useTranslations('builder');
  return (
    <Dialog>
      <DialogTrigger asChild>
        {/* กว้างเต็มคอลัมน์ทุกจอ เท่าปุ่มฝากกดบัตรของงานที่เต็มและปุ่มบนการ์ดงาน (ผู้ใช้ขอ 2026-10-16) */}
        <Button size="lg" className="w-full">
          {t('ctaRequest')}
        </Button>
      </DialogTrigger>
      <DialogContent title={tb('introTitle')} description={tb('intro')}>
        {/* ลำดับที่ทีมงานกด: วงกลมสีฟ้าแบบเดียวกับเลขเงื่อนไขในฟอร์ม */}
        <div
          aria-hidden
          className="flex items-center justify-between gap-1 rounded-2xl bg-surface-2 px-4 py-3"
        >
          {[1, 2, 3, 4].map((n) => (
            <Fragment key={n}>
              {n > 1 ? <span className="text-muted">→</span> : null}
              <span className="grid size-9 place-items-center rounded-full bg-primary font-mono text-sm font-semibold text-primary-ink">
                {n}
              </span>
            </Fragment>
          ))}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <DialogClose asChild>
            <Button type="button" variant="ghost" className="w-full sm:w-auto">
              {tb('introCancel')}
            </Button>
          </DialogClose>
          <Button asChild className="w-full sm:w-auto">
            <Link href={`/agent/new?listing=${slug}`}>{tb('introCta')}</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
