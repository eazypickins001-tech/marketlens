'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireSession } from '@/lib/guard';
import { parseCompetitors, runBrief, saveTenantInputs } from '@/lib/pipeline';

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runOnboarding(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();

  const csv = String(formData.get('catalogue') ?? '').trim();
  const competitorsRaw = String(formData.get('competitors') ?? '');

  if (!csv) redirect('/onboarding?error=' + encodeURIComponent('Paste a catalogue CSV first.'));

  try {
    const competitors = parseCompetitors(competitorsRaw);
    const { cataloguePath, competitorsPath } = await saveTenantInputs(tenantKey, csv, competitors);
    const result = await runBrief(tenantKey, cataloguePath, competitorsPath);

    revalidatePath('/dashboard');
    revalidatePath('/confirm');

    if (!result.ok) {
      redirect(
        '/onboarding?error=' +
          encodeURIComponent(`Run failed after ${Math.round(result.durationMs / 1000)}s: ${result.summary}`),
      );
    }

    const lines = result.summary.split('\n').filter(Boolean).slice(-4).join(' · ');
    redirect('/confirm?ran=' + encodeURIComponent(lines));
  } catch (error) {
    if (isRedirect(error)) throw error;
    redirect('/onboarding?error=' + encodeURIComponent(toMessage(error)));
  }
}

function isRedirect(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { digest?: string }).digest?.startsWith('NEXT_REDIRECT') === true;
}
