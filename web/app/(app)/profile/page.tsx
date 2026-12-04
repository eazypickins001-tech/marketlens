export const dynamic = 'force-dynamic';

import Link from 'next/link';

import { requireSession } from '@/lib/guard';
import { loadProfile } from '@/lib/profile';
import { updateProfile } from './actions';

const INPUT =
  'w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20';

const COUNTRIES = [
  'Rwanda',
  'Kenya',
  'Uganda',
  'Tanzania',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Other',
];

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { email, tenantKey } = await requireSession();
  const params = await searchParams;
  const saved = params.saved === '1';
  const error = typeof params.error === 'string' ? params.error : null;
  const profile = await loadProfile(tenantKey);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-ink/60">
          This is what the brief uses to talk about your business, and what we use when you ask for
          help.
        </p>
      </div>

      {saved ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Profile saved.
        </div>
      ) : null}
      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      <form action={updateProfile} className="space-y-5">
        <section className="space-y-4 rounded-xl border border-line bg-card p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Business name</span>
              <input
                name="businessName"
                required
                defaultValue={profile?.businessName ?? ''}
                placeholder="GreenBuild Construction Ltd"
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Your name</span>
              <input
                name="contactName"
                defaultValue={profile?.contactName ?? ''}
                placeholder="Aline Uwase"
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Store URL</span>
              <input
                name="storeUrl"
                defaultValue={profile?.storeUrl ?? ''}
                placeholder="https://yourstore.com"
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Phone (optional)</span>
              <input
                name="phone"
                defaultValue={profile?.phone ?? ''}
                placeholder="+250 7xx xxx xxx"
                className={INPUT}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-ink/70">Country</span>
              <select name="country" defaultValue={profile?.country ?? ''} className={INPUT}>
                <option value="">Choose a country</option>
                {COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </label>
            <div className="space-y-1 text-sm">
              <span className="text-ink/70">Account email</span>
              <p className="rounded-lg border border-line bg-surface px-3 py-2 text-ink/60">{email}</p>
              <p className="text-xs text-ink/45">Sign-in is by email link. Change it in admin.</p>
            </div>
          </div>

          <div className="flex flex-col items-stretch gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
            <button
              type="submit"
              className="w-full rounded-lg bg-brand px-4 py-2 text-center text-sm font-medium text-on-brand hover:bg-brand-hover sm:w-auto"
            >
              Save profile
            </button>
            <Link href="/dashboard" className="text-sm text-ink/60 hover:text-ink">
              Back to dashboard
            </Link>
          </div>
        </section>
      </form>

      <p className="text-xs text-ink/45">
        Tenant {tenantKey}. Your data stays with this account.
      </p>
    </div>
  );
}
