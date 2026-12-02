import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/guard';
import { NavIcon } from './nav-icons';
import { ExternalNavLink, NavLink } from './nav-link';
import { ThemeToggle } from './theme-toggle';
import { logout } from './actions';

async function pendingCount(tenantKey: string): Promise<number> {
  try {
    const result = await db().query<{ count: string }>(
      `SELECT count(*) AS count FROM match_pending WHERE tenant_key = $1`,
      [tenantKey],
    );
    return Number(result.rows[0]?.count ?? 0);
  } catch {
    // A badge must never take the page down.
    return 0;
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const admin = isAdmin(session.email);
  const pending = await pendingCount(session.tenantKey);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
          <NavLink href="/dashboard" exact>
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-xs font-bold text-on-brand">
              M
            </span>
            <span className="text-base font-semibold tracking-tight text-ink">MarketLens</span>
          </NavLink>

          <nav className="flex gap-2 text-sm">
            <NavLink href="/dashboard" exact>
              <NavIcon name="dashboard" />
              Dashboard
            </NavLink>
            <NavLink href="/confirm">
              <NavIcon name="confirm" />
              Confirm
              {pending > 0 ? (
                <span className="ml-0.5 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold leading-none text-on-accent">
                  {pending}
                </span>
              ) : null}
            </NavLink>
            <NavLink href="/onboarding">
              <NavIcon name="prices" />
              PriceLens
            </NavLink>
            <ExternalNavLink href="/go/ranklens">
              <NavIcon name="rank" />
              RankLens
            </ExternalNavLink>
            <NavLink href="/billing">
              <NavIcon name="billing" />
              Billing
            </NavLink>
            <NavLink href="/profile">
              <NavIcon name="profile" />
              Profile
            </NavLink>
            <NavLink href="/help">
              <NavIcon name="help" />
              Help
            </NavLink>
            <ExternalNavLink href="/">
              <NavIcon name="site" />
              Home
            </ExternalNavLink>
            {admin ? (
              <NavLink href="/admin">
                <NavIcon name="admin" />
                Admin
              </NavLink>
            ) : null}
          </nav>

          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-ink/60 sm:inline">{session.displayName}</span>
            <ThemeToggle />
            <form action={logout}>
              <button className="rounded-lg border border-line px-3 py-1.5 text-ink/80 hover:bg-ink/5">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
