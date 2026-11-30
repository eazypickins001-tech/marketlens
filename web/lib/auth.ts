import { createHash, randomBytes } from 'node:crypto';

import { db, ensureTables, tenantKey } from './db';

const TOKEN_TTL_MINUTES = 20;

export function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Signup is open by default: any well-formed address can start a trial.
 * Set SIGNUP_OPEN=false to go back to the allowlist-only gate.
 */
export function isAllowed(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_SHAPE.test(normalized)) return false;

  if ((process.env.SIGNUP_OPEN ?? 'true').toLowerCase() !== 'false') return true;

  const list = allowedEmails();
  return list.length > 0 && list.includes(normalized);
}

const hash = (token: string): string => createHash('sha256').update(token).digest('hex');

export async function createLoginToken(email: string): Promise<string> {
  await ensureTables();
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000);

  await db().query(
    `INSERT INTO web_login_token (tenant_key, token_hash, email, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [tenantKey(), hash(token), email.toLowerCase(), expires],
  );

  return token;
}

/** Single use: the token is burned even if the session is never used. */
export async function consumeLoginToken(token: string): Promise<string | null> {
  await ensureTables();
  const result = await db().query<{ email: string }>(
    `UPDATE web_login_token
        SET used_at = now()
      WHERE tenant_key = $1
        AND token_hash = $2
        AND used_at IS NULL
        AND expires_at > now()
      RETURNING email`,
    [tenantKey(), hash(token)],
  );
  return result.rows[0]?.email ?? null;
}

export interface SendResult {
  delivered: boolean;
  reason?: string;
}

export async function sendMagicLink(email: string, url: string): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BRIEF_MAIL_FROM;

  if (!apiKey || !from) {
    // No mail configured yet: the link is printed so login still works.
    console.log(`[marketlens] magic link for ${email}: ${url}`);
    return { delivered: false, reason: 'email not configured; link printed to the server log' };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Your MarketLens sign-in link',
      html: `<p>Click to sign in. This link expires in ${TOKEN_TTL_MINUTES} minutes and can be used once.</p>
             <p><a href="${url}">Open MarketLens</a></p>`,
    }),
  });

  if (!response.ok) {
    const reason = `Resend returned ${response.status}`;
    // Never leave the user with neither an email nor a way in.
    console.log(`[marketlens] email failed (${reason}); magic link for ${email}: ${url}`);
    return { delivered: false, reason };
  }
  return { delivered: true };
}
