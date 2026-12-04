import { readSession } from '@/lib/session';
import { requestLink } from './actions';

type Tone = 'ok' | 'info' | 'error';

const MESSAGES: Record<string, { tone: Tone; text: string }> = {
  sent: { tone: 'ok', text: 'Check your inbox for the sign-in link.' },
  logged: {
    tone: 'info',
    text: 'Email could not be sent, so the sign-in link was written to the server log. Run: journalctl -u marketlens-web -n 40 --no-pager | grep "magic link"',
  },
  signedout: { tone: 'info', text: 'You are signed out. Request a link for the email you want to use.' },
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
  // Do not redirect away when a session exists. You must be able to reach this
  // form to request a link for a different email, and Sign out must stay
  // reachable even if the header is cramped on mobile.
  const session = await readSession();

  const params = await searchParams;
  const key = Object.keys(MESSAGES).find((candidate) => candidate in params);
  const message = key ? MESSAGES[key] : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 sm:px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">MarketLens</h1>
          <p className="mt-1 text-sm text-ink/60">Competitive intelligence for e-commerce</p>
        </div>

        {session ? (
          <div className="mb-4 rounded-lg border border-line bg-card px-3 py-2 text-xs leading-relaxed text-ink/70">
            You are signed in as <strong className="text-ink">{session.email}</strong>.{' '}
            <a href="/dashboard" className="font-medium text-brand-ink hover:underline">
              Continue to the dashboard
            </a>{' '}
            or{' '}
            <a href="/logout" className="font-medium text-brand-ink hover:underline">
              sign out
            </a>{' '}
            to use another email.
          </div>
        ) : null}

        <div className="rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-6">
          <form action={requestLink} className="space-y-4">
            <label className="block text-sm font-medium text-ink/80" htmlFor="email">
              Work email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              className="w-full rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-brand px-3 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover"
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

        <p className="mt-6 text-center text-xs text-ink/45">
          No passwords. A one-time link is emailed to you and expires in 20 minutes.
        </p>
      </div>
    </main>
  );
}
