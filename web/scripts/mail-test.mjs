/**
 * Send one test email through Resend.
 *
 *   npm run mail:test -- you@example.com
 *
 * Without a verified domain, Resend's test sender only delivers to the address
 * that owns the API key. That is enough to prove the integration end to end.
 */

const key = process.env.RESEND_API_KEY;
const from = process.env.BRIEF_MAIL_FROM || 'MarketLens <onboarding@resend.dev>';
const to = process.argv[2] || (process.env.ALLOWED_EMAILS || '').split(',')[0]?.trim();

if (!key) {
  console.error('RESEND_API_KEY is not set. Add it to web/.env.local first.');
  process.exit(1);
}
if (!to) {
  console.error('No recipient. Pass one: npm run mail:test -- you@example.com');
  process.exit(1);
}

console.log(`from: ${from}`);
console.log(`to:   ${to}`);

const response = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    from,
    to: [to],
    subject: 'MarketLens mail test',
    html: '<p>If you are reading this, MarketLens can send email.</p>',
  }),
});

const body = await response.text();
console.log(`status: ${response.status}`);
console.log(body);

if (!response.ok) process.exit(1);
