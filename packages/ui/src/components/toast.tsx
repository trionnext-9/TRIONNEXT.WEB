'use client';

import { Toaster as SonnerToaster, toast } from 'sonner';

export { toast };

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      toastOptions={{ classNames: { toast: 'border border-line bg-surface text-ink font-sans' } }}
    />
  );
}
