import { redirect } from 'next/navigation';

import { readSession } from '@/lib/session';
import { requestLink } from './actions';

type Tone = 'ok' | 'info' | 'error';

const MESSAGES: Record<string, { tone: Tone; text: string }> = {
  sent: { tone: 'ok', text: 'Check your inbox for the sign-in link.' },
  logged: {
    tone: 'info',
    text: 'Email could not be sent, so the sign-in link was written to the server log. Run: journalctl -u marketlens-web -n 40 --no-pager | grep "magic link"',
  },
  notallowed: { tone: 'error', text: 'That address is not on the access list.' },
  expired: { tone: 'error', text: 'That link has expired or was already used.' },
  missing: { tone: 'error', text: 'That link was incomplete.' },
  invalid: { tone: 'error', text: 'Enter a valid email address.' },
};

const TONE: Record<Tone, string> = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await readSession();
  if (session) redirect('/dashboard');

  const params = await searchParams;
  const key = Object.keys(MESSAGES).find((candidate) => candidate in params);
  const message = key ? MESSAGES[key] : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">MarketLens</h1>
          <p className="mt-1 text-sm text-slate-500">Competitive intelligence for e-commerce</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <form action={requestLink} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700" htmlFor="email">
              Work email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Send sign-in link
            </button>
          </form>

          {message ? (
            <p className={`mt-4 rounded-lg border px-3 py-2 text-xs leading-relaxed ${TONE[message.tone]}`}>
              {message.text}
            </p>
          ) : null}
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          No passwords. A one-time link is emailed to you and expires in 20 minutes.
        </p>
      </div>
    </main>
  );
}
