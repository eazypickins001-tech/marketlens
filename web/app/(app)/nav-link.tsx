'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const BASE = 'flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors';
const INACTIVE = 'text-ink/70 hover:bg-ink/5 hover:text-ink';
const ACTIVE = 'bg-brand-soft font-medium text-brand-ink';
const BRAND_ACTIVE = 'bg-brand-soft font-medium text-brand-ink';

export function NavLink({
  href,
  children,
  exact = false,
  brandWhenActive = false,
  className = '',
}: {
  href: string;
  children: React.ReactNode;
  exact?: boolean;
  brandWhenActive?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`${BASE} ${active ? (brandWhenActive ? BRAND_ACTIVE : ACTIVE) : INACTIVE} ${className}`}
    >
      {children}
    </Link>
  );
}

/** External destinations cannot know their active state. */
export function ExternalNavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} className={`${BASE} ${INACTIVE}`}>
      {children}
    </a>
  );
}
