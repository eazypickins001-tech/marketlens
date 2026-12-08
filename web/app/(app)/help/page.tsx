export const dynamic = 'force-dynamic';

import Link from 'next/link';

import { requireSession } from '@/lib/guard';

const CARD = 'rounded-xl border border-line bg-card p-4 sm:p-6';
const H2 = 'text-base font-semibold';
const STEP = 'ml-5 list-decimal space-y-1.5 text-sm text-ink/70';
const LINK = 'font-medium text-brand-ink hover:underline';

export default async function HelpPage() {
  const { displayName } = await requireSession();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Help</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink/60">
          {displayName}, this is everything you need for the first week. Two products, one account:
          PriceLens tells you what competitors charge, RankLens tells you where you rank.
        </p>
      </header>

      <section className={CARD}>
        <h2 className={H2}>Trial and what you can open</h2>
        <p className="mt-1 text-sm text-ink/60">
          Every new account starts with a 14-day trial. During the trial both PriceLens and RankLens
          are open, so you can test the whole promise before paying.
        </p>
        <ul className="mt-3 ml-5 list-disc space-y-1.5 text-sm text-ink/70">
          <li>After 14 days you keep only the product you pay for, or the bundle.</li>
          <li>
            PriceLens only: <strong>RankLens</strong> sends you to Billing with an upgrade note.
          </li>
          <li>
            RankLens only: <strong>PriceLens</strong> setup is locked until you add it or take the
            bundle.
          </li>
          <li>
            The bundle opens both, and you can change plan any time on{' '}
            <Link href="/billing" className={LINK}>
              Billing
            </Link>
            .
          </li>
        </ul>
      </section>

      <section className={CARD}>
        <h2 className={H2}>PriceLens: your first weekly brief</h2>
        <p className="mt-1 text-sm text-ink/60">
          Takes about ten minutes, once. After that it arrives by email.
        </p>
        <ol className={`mt-3 ${STEP}`}>
          <li>
            Open <Link href="/onboarding" className={LINK}>PriceLens</Link> and paste your catalogue.
            Only <code className="rounded bg-ink/5 px-1">title</code> and{' '}
            <code className="rounded bg-ink/5 px-1">price</code> are required. Add an optional{' '}
            <code className="rounded bg-ink/5 px-1">cost</code> column and we can check margin before recommending a price change.
          </li>
          <li>
            Add competitor product pages, one per line as{' '}
            <code className="rounded bg-ink/5 px-1">Name|url</code>. Start with three to five.
          </li>
          <li>Press <strong>Save and run collection</strong>. Each page is rendered in a real browser, so it can take a minute.</li>
          <li>
            Open <Link href="/confirm" className={LINK}>Confirm</Link>. Approve pairs you recognise,
            link products we could not identify, ignore the rest.
          </li>
          <li>
            That is it. The first run is a <strong>baseline</strong>: it records prices and changes
            nothing. Findings start from the second run.
          </li>
        </ol>
      </section>

      <section className={CARD}>
        <h2 className={H2}>RankLens: your search positions</h2>
        <p className="mt-1 text-sm text-ink/60">
          RankLens is a separate tool with its own login the first time, then it remembers you.
        </p>
        <ol className={`mt-3 ${STEP}`}>
          <li>Open <a href="/go/ranklens" className={LINK}>RankLens</a> from the menu.</li>
          <li>In the sidebar, open the project switcher and choose <strong>New project</strong>. Give it your domain.</li>
          <li>Go to <strong>Rank Tracking</strong> and add the keywords you actually sell on. Ten is a good start.</li>
          <li>Set the schedule to daily or weekly. More keywords means more data cost, not more insight.</li>
        </ol>
      </section>

      <section className={CARD}>
        <h2 className={H2}>RankLens: approve fixes and open a pull request</h2>
        <p className="mt-1 text-sm text-ink/60">
          The Fix Queue turns your latest site audit into specific on-page changes. Nothing is
          applied until you approve it, and nothing is merged without you.
        </p>
        <ol className={`mt-3 ${STEP}`}>
          <li>In RankLens, run a <strong>Site Audit</strong> on the project.</li>
          <li>Open <strong>Fix Queue</strong> and press <strong>Scan for fixes</strong>.</li>
          <li>Review each change, then Approve or Reject it.</li>
          <li>
            To apply approved fixes, connect the site repo once under <strong>GitHub connection</strong>.
            Use a fine-grained token with Contents and Pull requests read and write, limited to that
            repo.
          </li>
          <li>Press Apply via GitHub. RankLens opens a pull request. Review the diff, then merge or close it.</li>
        </ol>
        <p className="mt-3 text-sm text-ink/70">
          Supported files are Markdown, MDX, and HTML. The next completed audit marks an applied fix
          as Verified when the issue is gone. Fixes never merge themselves.
        </p>
      </section>

      <section className={CARD}>
        <h2 className={H2}>What arrives, and when</h2>
        <ul className="mt-3 ml-5 list-disc space-y-1.5 text-sm text-ink/70">
          <li><strong>Every Monday morning</strong> a brief is emailed to the address on this account.</li>
          <li>It lists what changed since the last run, plus the prices we are tracking.</li>
          <li>Nothing changed means nothing changed. A short brief is a result, not a fault.</li>
          <li>Every number comes from stored data. If we say a price moved, that price was fetched and saved.</li>
        </ul>
      </section>

      <section className={CARD}>
        <h2 className={H2}>If something looks wrong</h2>
        <dl className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line">
          {[
            [
              'A competitor sits under “Sources unavailable”',
              'Their site blocked us or is down. We report the failure rather than a price of zero. Try again next week, or remove the page.',
            ],
            [
              'A product is “unmatched”',
              'We would not guess. On Confirm, link it to a page we already watch, or ignore it.',
            ],
            [
              '“Nothing material changed”',
              'That is the honest answer for that week. It appears most weeks.',
            ],
            [
              'No brief in your inbox',
              'Check spam first. Then check the plan has not lapsed under Billing.',
            ],
            [
              'RankLens asks for a password',
              'Expected on the first visit: RankLens keeps its own sign-in. Use the same address.',
            ],
            [
              'You want fewer checks',
              'Fewer keywords costs less and produces more signal. Start small and add only what you act on.',
            ],
          ].map(([question, answer]) => (
            <div key={question} className="grid gap-1.5 px-4 py-3 sm:grid-cols-2 sm:gap-4">
              <dt className="text-sm font-medium">{question}</dt>
              <dd className="text-sm text-ink/70">
                {answer}
                {question === 'No brief in your inbox' ? (
                  <>
                    {' '}
                    <Link href="/billing" className={LINK}>
                      Open Billing
                    </Link>
                  </>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={CARD}>
        <h2 className={H2}>Plans and limits</h2>
        <p className="mt-2 text-sm text-ink/70">
          Every plan is monthly and includes the weekly brief. See{' '}
          <Link href="/billing" className={LINK}>Billing</Link> for what each tier covers. If a limit
          blocks you, the page says exactly which one and by how much.
        </p>
        <p className="mt-2 text-sm text-ink/70">
          Rank checks are the only part that calls a paid SERP provider. Site audits and Fix Queue
          changes do not. If rank checks get heavy, add your own DataForSEO key in RankLens settings
          and the checks use it instead.
        </p>
      </section>

      <p className="text-xs text-ink/45">
        Still stuck? Reply to any brief email. That inbox is read.
      </p>
    </div>
  );
}
