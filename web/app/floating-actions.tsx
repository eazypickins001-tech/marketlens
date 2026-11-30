'use client';

import { InstallApp } from './install-app';
import { ScrollTop } from './scroll-top';

/** Bottom-right stack: install button below, back-to-top above it. */
export function FloatingActions() {
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <div className="pointer-events-auto flex flex-col items-end gap-3">
        <ScrollTop />
        <InstallApp />
      </div>
    </div>
  );
}
