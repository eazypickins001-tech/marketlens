'use client';

import { InstallApp } from './install-app';
import { ScrollTop } from './scroll-top';

/** Bottom-right stack: install button below, back-to-top above it. */
export function FloatingActions() {
  return (
    <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-50 sm:bottom-6 sm:right-6 flex flex-col items-end gap-3">
      <div className="pointer-events-auto flex flex-col items-end gap-3">
        <ScrollTop />
        <InstallApp />
      </div>
    </div>
  );
}
