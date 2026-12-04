'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Renders the saved brief inline and grows to the document height.
 * The brief is static HTML; allow-same-origin is only so the parent can
 * measure it. Scripts stay disabled.
 */
export function BriefFrame({ html, title }: { html: string; title: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  const measure = useCallback(() => {
    const frame = frameRef.current;
    const doc = frame?.contentDocument;
    if (!doc) return;
    const next = Math.max(
      doc.documentElement?.scrollHeight ?? 0,
      doc.body?.scrollHeight ?? 0,
      480,
    );
    setHeight(next + 2);
  }, []);

  useEffect(() => {
    measure();
    const first = window.setTimeout(measure, 120);
    const second = window.setTimeout(measure, 600);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.removeEventListener('resize', measure);
    };
  }, [html, measure]);

  return (
    <iframe
      ref={frameRef}
      title={title}
      srcDoc={html}
      sandbox="allow-same-origin"
      scrolling="no"
      onLoad={measure}
      style={height ? { height: `${height}px` } : undefined}
      className="block min-h-[480px] w-full rounded-xl border border-line bg-white"
    />
  );
}
