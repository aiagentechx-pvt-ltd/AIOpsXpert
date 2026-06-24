import type { PropsWithChildren } from 'react';

export function StatusPill({ tone, children }: PropsWithChildren<{ tone: 'neutral' | 'success' | 'warning' | 'danger' }>) {
  return <span className={`status-pill status-pill--${tone}`}>{children}</span>;
}
