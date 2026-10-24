import { prisma } from '@trionnext/db';
import { teamModules } from '@trionnext/shared';

/**
 * ทีมชั่วคราวที่เปิดทุกเมนูของ ADMIN ให้บัญชีนี้ — test ของแต่ละเมนูไม่ต้องผูกกับเมนูเริ่มต้นของทีม CRM/ACC
 * คืนฟังก์ชันลบทีม (สมาชิก/เมนูลบตาม cascade) ใช้ใน afterAll
 */
export async function grantAllMenus(adminId: string, tag: string): Promise<() => Promise<void>> {
  const team = await prisma.adminTeam.create({
    data: {
      name: `test-all-${tag}-${Date.now()}`,
      modules: { create: teamModules().map((m) => ({ moduleKey: m.key })) },
      members: { create: { adminId } },
    },
    select: { id: true },
  });
  return async () => {
    await prisma.adminTeam.delete({ where: { id: team.id } });
  };
}
