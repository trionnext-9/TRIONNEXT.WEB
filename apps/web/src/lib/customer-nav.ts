import { getTranslations } from 'next-intl/server';

import { type SideNavGroup } from '@/components/account-side-nav';

import { ACCOUNT_GROUPS, ACCOUNT_MENU } from './account-menu';
import { type Me } from './types';

/** กลุ่มเมนูของลูกค้า (ใช้ร่วม: แถบข้างจอใหญ่, แผงเมนูบนมือถือ, แถบบนหน้าบัญชี) */
export async function customerNavGroups(me: Me | null): Promise<SideNavGroup[]> {
  const t = await getTranslations('accountMenu');
  const kycApproved = me?.kycStatus === 'APPROVED';
  return ACCOUNT_GROUPS.map((g) => ({
    label: g === 'main' ? '' : t(`groups.${g}`),
    items: ACCOUNT_MENU.filter((m) => m.group === g).map((m) => ({
      href: m.href,
      label: t(`items.${m.key}.label`),
      soon: !m.ready,
      badge:
        m.kyc && !kycApproved
          ? t('kycRequired')
          : m.key === 'verify' && kycApproved
            ? t('kycDone')
            : undefined,
    })),
  }));
}
