import * as React from 'react';

import { cn } from '../cn';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-surface-2 motion-reduce:animate-none', className)} {...props} />;
}
