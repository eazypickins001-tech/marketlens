import { isAdmin } from '@/lib/admin';
import { requireSession } from '@/lib/guard';
import { NavIcon } from './nav-icons';
import { logout } from './actions';

const ITEM = 'flex items-center gap-1.5 hover:text-slate-900';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const admin = isAdmin(session.email);

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3.5">
          <a href="/dashboard" className="text-base font-semibold tracking-tight">
            MarketLens
          </a>
          <nav className="flex gap-5 text-sm text-slate-600">
            <a href="/dashboard" className={ITEM}>
              <NavIcon name="dashboard" />
              Dashboard
            </a>
            <a href="/confirm" className={ITEM}>
              <NavIcon name="confirm" />
              Confirm
            </a>
            <a href="/onboarding" className={ITEM}>
              <NavIcon name="prices" />
              PriceLens
            </a>
            <a href="/go/ranklens" className={ITEM}>
              <NavIcon name="rank" />
              RankLens
            </a>
            <a href="/billing" className={ITEM}>
              <NavIcon name="billing" />
              Billing
            </a>
            <a href="/help" className={ITEM}>
              <NavIcon name="help" />
              Help
            </a>
            {admin ? (
              <a href="/admin" className={ITEM}>
                <NavIcon name="admin" />
                Admin
              </a>
            ) : null}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <span className="hidden text-slate-500 sm:inline">{session.displayName}</span>
            <form action={logout}>
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50">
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
