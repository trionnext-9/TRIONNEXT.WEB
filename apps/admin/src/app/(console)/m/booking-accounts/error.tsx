'use client';

import { OpsError } from '@/components/ops-ui';

/** error boundary ของหน้า — retry() ดึงข้อมูลจาก server ใหม่ */
export default function OpsErrorBoundary({ retry }: { error: Error; retry: () => void }) {
  return <OpsError retry={retry} />;
}
