'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faXmark } from '@fortawesome/free-solid-svg-icons';
import Link from 'next/link';
import { useState } from 'react';

const LINKS = [
  { href: '#pricelens', label: 'PriceLens' },
  { href: '#ranklens', label: 'RankLens' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#compare', label: 'Compare' },
];

export function LandingMenu({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative md:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
        className="rounded-lg border border-line p-2 text-ink/80 hover:bg-ink/5"
      >
        <FontAwesomeIcon icon={open ? faXmark : faBars} className="h-4 w-4" fixedWidth />
      </button>

      {open ? (
        <div className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-line bg-card p-1.5 shadow-xl">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm text-ink/75 hover:bg-ink/5 hover:text-ink"
            >
              {link.label}
            </a>
          ))}
          <div className="mt-1 border-t border-line pt-1">
            <Link
              href={signedIn ? '/dashboard' : '/login'}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-brand-ink hover:bg-ink/5"
            >
              {signedIn ? 'Dashboard' : 'Sign in'}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
