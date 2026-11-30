import Link from 'next/link';

import { isAdmin } from '@/lib/admin';
import { requireSession } from '@/lib/guard';
import { logout } from './actions';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const admin = isAdmin(session.email);

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3.5">
          <Link href="/dashboard" className="text-base font-semibold tracking-tight">
            MarketLens
          </Link>
          <nav className="flex gap-5 text-sm text-slate-600">
            <Link href="/dashboard" className="hover:text-slate-900">
              Dashboard
            </Link>
            <Link href="/confirm" className="hover:text-slate-900">
              Confirm
            </Link>
            <Link href="/onboarding" className="hover:text-slate-900">
              PriceLens
            </Link>
            <a href="/go/ranklens" className="hover:text-slate-900">
              RankLens
            </a>
            <Link href="/billing" className="hover:text-slate-900">
              Billing
            </Link>
            <Link href="/help" className="hover:text-slate-900">
              Help
            </Link>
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
