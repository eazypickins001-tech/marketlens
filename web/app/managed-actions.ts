'use server';

import { redirect } from 'next/navigation';

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * A lead for the managed (done for you) path. Phase F is hand onboarding, so
 * this lands in the operator's inbox rather than creating a tenant.
 */
export async function requestManagedSetup(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const store = String(formData.get('store') ?? '').trim();
  const competitors = String(formData.get('competitors') ?? '').trim();
  const note = String(formData.get('note') ?? '').trim();
  const trap = String(formData.get('company_website') ?? '').trim();

  // Bots fill the hidden field; humans never see it.
  if (trap) redirect('/?managed=sent#managed');
  if (!EMAIL_SHAPE.test(email) || !store) redirect('/?managed=invalid#managed');

  const lines = [
    'Managed setup request',
    '',
    `Email: ${email}`,
    `Store: ${store}`,
    `Competitors: ${competitors || 'not given'}`,
    '',
    note || 'No extra notes.',
  ];

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BRIEF_MAIL_FROM;
  const inbox = process.env.MANAGED_INBOX ?? 'geraldnoria@gmail.com';

  if (apiKey && from) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [inbox],
        reply_to: email,
        subject: `Managed setup: ${store}`,
        text: lines.join('\n'),
      }),
    });
    if (!response.ok) {
      // Never drop a lead because a mail API hiccupped.
      console.error(`[marketlens] managed setup mail failed: ${response.status}`);
      console.log(`[marketlens] managed setup lead:\n${lines.join('\n')}`);
    }
  } else {
    console.log(`[marketlens] managed setup lead:\n${lines.join('\n')}`);
  }

  redirect('/?managed=sent#managed');
}
