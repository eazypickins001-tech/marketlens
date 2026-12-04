import { isAdmin } from '@/lib/admin';
import { db } from '@/lib/db';
import { requireSession } from '@/lib/guard';
import { AppNav } from './app-nav';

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
      <AppNav
        displayName={session.displayName}
        email={session.email}
        pending={pending}
        admin={admin}
      />

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
