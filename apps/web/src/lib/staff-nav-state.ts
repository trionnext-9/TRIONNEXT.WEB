/**
 * localStorage key สถานะเปิด/ปิดแถบเมนูทีมงาน ('open' | 'closed') — key เดียวกับปุ่ม ☰ ของหลังบ้าน
 * (apps/admin sidebar-toggle) ซึ่งอยู่โดเมนเดียวกัน: ปิดแถบที่หน้าเว็บแล้วกดเมนูเข้าหลังบ้าน แถบก็ยังปิดอยู่ (และกลับกัน)
 * ใช้ทั้งใน StaffSidebarToggle (client) และสคริปต์ใน [locale]/layout.tsx (server) จึงแยกไว้ไฟล์ธรรมดา
 */
export const STAFF_NAV_KEY = 'tn-admin-nav';
