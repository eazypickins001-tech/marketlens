'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faChevronDown, faXmark } from '@fortawesome/free-solid-svg-icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { NavIcon, type NavIconName } from './nav-icons';
import { ThemeToggle } from './theme-toggle';

type MenuItem = {
  href: string;
  label: string;
  icon: NavIconName;
  external?: boolean;
  badge?: number;
};

const PRICE_PATHS = ['/onboarding', '/confirm', '/reports', '/competitors'];

function initials(name: string): string {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function AppNav({
  displayName,
  email,
  pending,
  admin,
}: {
  displayName: string;
  email: string;
  pending: number;
  admin: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'price' | 'account' | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent): void {
      if (openMenu && headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const priceActive = PRICE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  const priceItems: MenuItem[] = [
    { href: '/onboarding', label: 'PriceLens overview', icon: 'prices' },
    { href: '/confirm', label: 'Confirm matches', icon: 'confirm', badge: pending },
    { href: '/reports', label: 'Reports', icon: 'reports' },
    { href: '/competitors', label: 'Competitor pages', icon: 'competitors' },
  ];

  const accountItems: MenuItem[] = [
    { href: '/billing', label: 'Billing', icon: 'billing' },
    { href: '/profile', label: 'Profile', icon: 'profile' },
    { href: '/help', label: 'Help', icon: 'help' },
    ...(admin ? [{ href: '/admin', label: 'Admin', icon: 'admin' as NavIconName }] : []),
    { href: '/', label: 'Home page', icon: 'site', external: true },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-card/95 backdrop-blur">
      <div
        ref={headerRef}
        className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6"
      >
        <Link href="/dashboard" className="flex shrink-0 items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-xs font-bold text-on-brand">
            M
          </span>
          <span className="text-base font-semibold tracking-tight text-ink">MarketLens</span>
        </Link>

        <nav className="hidden items-center gap-0.5 text-sm lg:flex" aria-label="Main">
          <NavItem href="/dashboard" label="Dashboard" icon="dashboard" exact />
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'price' ? null : 'price')}
              aria-expanded={openMenu === 'price'}
              aria-haspopup="menu"
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-2 transition-colors ${
                priceActive
                  ? 'bg-brand-soft font-medium text-brand-ink'
                  : 'text-ink/70 hover:bg-ink/5 hover:text-ink'
              }`}
            >
              <NavIcon name="prices" />
              PriceLens
              <FontAwesomeIcon icon={faChevronDown} className="h-2.5 w-2.5 opacity-60" aria-hidden />
            </button>
            {openMenu === 'price' ? (
              <div className="absolute left-0 top-full z-50 mt-2 w-60 rounded-xl border border-line bg-card p-1.5 shadow-xl">
                <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium uppercase tracking-wide text-ink/45">
                  PriceLens
                </p>
                {priceItems.map((item) => (
                  <MenuRow key={item.href} item={item} />
                ))}
              </div>
            ) : null}
          </div>
          <NavItem href="/go/ranklens" label="RankLens" icon="rank" external />
          <NavItem href="/billing" label="Billing" icon="billing" />
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>

          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'account' ? null : 'account')}
              aria-expanded={openMenu === 'account'}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-lg border border-line px-2 py-1.5 text-sm text-ink/80 hover:bg-ink/5"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-soft text-[10px] font-semibold text-brand-ink">
                {initials(displayName)}
              </span>
              <span className="max-w-32 truncate">{displayName}</span>
              <FontAwesomeIcon icon={faChevronDown} className="h-2.5 w-2.5 opacity-60" aria-hidden />
            </button>
            {openMenu === 'account' ? (
              <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-line bg-card p-1.5 shadow-xl">
                <div className="px-2.5 pb-2 pt-1.5">
                  <p className="truncate text-xs font-medium text-ink">{displayName}</p>
                  <p className="mt-0.5 truncate text-[11px] text-ink/45">{email}</p>
                </div>
                <div className="border-t border-line pt-1">
                  {accountItems.map((item) => (
                    <MenuRow key={item.href} item={item} />
                  ))}
                </div>
                <a
                  href="/logout"
                  className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink/70 hover:bg-ink/5"
                >
                  Sign out
                </a>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="rounded-lg border border-line p-2 text-ink/80 hover:bg-ink/5"
            >
              <FontAwesomeIcon icon={mobileOpen ? faXmark : faBars} className="h-4 w-4" fixedWidth />
            </button>
          </div>
        </div>
      </div>
      </header>

      {mobileOpen ? (
        <div
          id="mobile-menu"
          className="fixed inset-x-0 top-14 bottom-0 z-50 overflow-y-auto overscroll-contain border-t border-line bg-surface lg:hidden"
        >
          <div className="space-y-6 px-4 py-5 pb-24">
            <section>
              <p className="px-3 text-[11px] font-medium uppercase tracking-wide text-ink/45">
                Overview
              </p>
              <div className="mt-1 space-y-0.5">
                <MobileRow item={{ href: '/dashboard', label: 'Dashboard', icon: 'dashboard' }} exact />
              </div>
            </section>

            <section>
              <p className="px-3 text-[11px] font-medium uppercase tracking-wide text-ink/45">
                PriceLens
              </p>
              <div className="mt-1 space-y-0.5">
                {priceItems.map((item) => (
                  <MobileRow key={item.href} item={item} />
                ))}
              </div>
            </section>

            <section>
              <p className="px-3 text-[11px] font-medium uppercase tracking-wide text-ink/45">
                Products
              </p>
              <div className="mt-1 space-y-0.5">
                <MobileRow item={{ href: '/go/ranklens', label: 'RankLens', icon: 'rank', external: true }} />
                <MobileRow item={{ href: '/billing', label: 'Billing', icon: 'billing' }} />
              </div>
            </section>

            <section>
              <p className="px-3 text-[11px] font-medium uppercase tracking-wide text-ink/45">
                Account
              </p>
              <div className="mt-1 space-y-0.5">
                <MobileRow item={{ href: '/profile', label: 'Profile', icon: 'profile' }} />
                <MobileRow item={{ href: '/help', label: 'Help', icon: 'help' }} />
                {admin ? <MobileRow item={{ href: '/admin', label: 'Admin', icon: 'admin' }} /> : null}
                <MobileRow item={{ href: '/', label: 'Home page', icon: 'site', external: true }} />
              </div>
            </section>

            <div className="border-t border-line pt-4">
              <p className="truncate px-3 text-xs text-ink/45">
                Signed in as <span className="text-ink/70">{email}</span>
              </p>
              <a
                href="/logout"
                className="mt-2 flex items-center justify-center rounded-lg border border-line px-3 py-2.5 text-sm font-medium text-ink/80 hover:bg-ink/5"
              >
                Sign out
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function isActive(pathname: string, href: string, exact = false): boolean {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

function MenuRow({ item }: { item: MenuItem }) {
  const pathname = usePathname();
  const active = !item.external && isActive(pathname, item.href);

  const className = `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
    active ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink/70 hover:bg-ink/5 hover:text-ink'
  }`;

  const content = (
    <>
      <NavIcon name={item.icon} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge ? <Badge count={item.badge} /> : null}
    </>
  );

  return item.external ? (
    <a href={item.href} className={className}>
      {content}
    </a>
  ) : (
    <Link href={item.href} aria-current={active ? 'page' : undefined} className={className}>
      {content}
    </Link>
  );
}

function MobileRow({ item, exact = false }: { item: MenuItem; exact?: boolean }) {
  const pathname = usePathname();
  const active = !item.external && isActive(pathname, item.href, exact);

  const className = `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
    active ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink/75 hover:bg-ink/5 hover:text-ink'
  }`;

  const content = (
    <>
      <NavIcon name={item.icon} />
      <span className="min-w-0 flex-1">{item.label}</span>
      {item.badge ? <Badge count={item.badge} /> : null}
    </>
  );

  return item.external ? (
    <a href={item.href} className={className}>
      {content}
    </a>
  ) : (
    <Link href={item.href} aria-current={active ? 'page' : undefined} className={className}>
      {content}
    </Link>
  );
}

function NavItem({
  href,
  label,
  icon,
  external = false,
  exact = false,
}: {
  href: string;
  label: string;
  icon: NavIconName;
  external?: boolean;
  exact?: boolean;
}) {
  const pathname = usePathname();
  const active = !external && isActive(pathname, href, exact);
  const className = `flex items-center gap-1.5 rounded-md px-2.5 py-2 transition-colors ${
    active ? 'bg-brand-soft font-medium text-brand-ink' : 'text-ink/70 hover:bg-ink/5 hover:text-ink'
  }`;
  const content = (
    <>
      <NavIcon name={icon} />
      {label}
    </>
  );

  return external ? (
    <a href={href} className={className}>
      {content}
    </a>
  ) : (
    <Link href={href} aria-current={active ? 'page' : undefined} className={className}>
      {content}
    </Link>
  );
}

function Badge({ count }: { count: number }) {
  return (
    <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-on-accent">
      {count}
    </span>
  );
}
