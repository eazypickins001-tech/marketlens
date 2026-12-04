/**
 * Email delivery via Resend.
 *
 * Kept free of database and file access so it can be unit-tested with a fake
 * fetch. The caller decides the subject; this only transports.
 */

export interface MailMessage {
  to: string;
  from: string;
  subject: string;
  /** Where a reply should land, when it is not the sender. */
  replyTo?: string;
  html: string;
  text: string;
}

export interface MailResult {
  ok: boolean;
  id?: string;
  reason?: string;
}

interface ResendResponse {
  id?: string;
  message?: string;
}

export async function sendEmail(
  apiKey: string,
  message: MailMessage,
  fetchImpl: typeof fetch = fetch,
): Promise<MailResult> {
  if (!apiKey) return { ok: false, reason: 'RESEND_API_KEY is not set' };
  if (!message.to) return { ok: false, reason: 'no recipient' };
  if (!message.from) return { ok: false, reason: 'no sender' };

  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as ResendResponse;
      return { ok: false, reason: body.message ?? `Resend returned ${response.status}` };
    }

    const body = (await response.json().catch(() => ({}))) as ResendResponse;
    return { ok: true, ...(body.id ? { id: body.id } : {}) };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/** Human-readable subject, so the inbox shows the news before the open. */
export function briefSubject(findings: number): string {
  if (findings === 0) return 'Your Monday price check: all quiet';
  return `Your Monday price check: ${findings} thing${findings === 1 ? '' : 's'} worth a look`;
}

const LABELS: Record<string, string> = {
  PRICE_DROP: 'Competitor price fell',
  PRICE_RISE: 'Competitor price rose',
  STOCK_OUT: 'Competitor out of stock',
  PRICE_RISES_3: 'Three price rises in a row',
  COMPETITOR_UNDERCUTS: 'Competitor undercuts you',
  PRICE_ADVANTAGE: 'You undercut the competitor',
  RANK_DROP: 'Search position fell',
  DROPPED_OUT_OF_TOP_10: 'Left the top 10',
  COMPETITOR_OVERTAKES_US: 'Competitor overtook you',
};

/** Plain-text alternative. Some clients and most spam filters prefer one. */
export function briefText(
  tenantName: string,
  findings: Array<{
    type: string;
    subjectId: string;
    subjectLabel?: string;
    oldValue: number | null;
    newValue: number | null;
  }>,
  strategy?: string,
  dashboardUrl?: string,
  actions?: string[],
  withheldRanks?: number,
  unconfirmedRanks?: Array<{ keyword: string; min: number; max: number; state: string }>,
): string {
  const lines = [`${tenantName} - your Monday price check`, '', 'I had a look at your market this week. Here is the honest picture.', ''];

  if (findings.length === 0) {
    lines.push('All quiet this week. Nothing material changed.');
  } else {
    for (const finding of findings) {
      const label = LABELS[finding.type] ?? finding.type;
      const subject = finding.subjectLabel ?? finding.subjectId;
      const before = finding.oldValue === null ? '-' : String(finding.oldValue);
      const after = finding.newValue === null ? '-' : String(finding.newValue);
      const comparison =
        finding.type === 'PRICE_ADVANTAGE' || finding.type === 'COMPETITOR_UNDERCUTS';
      lines.push(
        comparison
          ? `- ${label}: ${subject} (you ${before} vs them ${after})`
          : `- ${label}: ${subject} (${before} -> ${after})`,
      );
    }
  }

  if (strategy) {
    lines.push('', 'What to do next:', strategy);
  }

  if (actions && actions.length > 0) {
    lines.push('', 'Do this first:');
    actions.forEach((action, index) => lines.push(`${index + 1}. ${action}`));
    lines.push('', 'Too busy? Reply to this email and we will do it for you.');
  }

  if (withheldRanks && withheldRanks > 0) {
    lines.push('', `${withheldRanks} keyword change(s) are awaiting confirmation and were left out.`);
  }

  if (unconfirmedRanks && unconfirmedRanks.length > 0) {
    lines.push('', 'Unconfirmed rankings:');
    for (const row of unconfirmedRanks) {
      lines.push(`- ${row.keyword}: between #${row.min} and #${row.max} (${row.state})`);
    }
    lines.push('These wait for the next check or Search Console confirmation.');
  }

  if (dashboardUrl) {
    lines.push('', `Open the dashboard: ${dashboardUrl}/dashboard`);
  }

  lines.push('', 'Figures come from stored facts only. Reply to this email to change what you track, or if you want a second pair of eyes on any of it.');
  return lines.join('\n');
}
