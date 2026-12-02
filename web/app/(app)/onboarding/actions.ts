'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { canAccess, upgradeMessage } from '@/lib/access';
import { requireSession } from '@/lib/guard';
import { countCatalogueRows, parseCompetitors, runBrief, saveTenantInputs } from '@/lib/pipeline';
import { db } from '@/lib/db';
import { resolveLimits } from '@/lib/limits';
import { canUseProduct } from '@/lib/plans';
import { PRODUCT_PLANS } from '@/lib/products';
import { getOrStartSubscription } from '@/lib/subscription';

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runOnboarding(formData: FormData): Promise<void> {
  const { tenantKey } = await requireSession();

  const businessName = String(formData.get('businessName') ?? '').trim();
  const contactName = String(formData.get('contactName') ?? '').trim();
  const storeUrl = String(formData.get('storeUrl') ?? '').trim();
  const country = String(formData.get('country') ?? '').trim();
  const phone = String(formData.get('phone') ?? '').trim();

  if (storeUrl && !/^https?:\/\//i.test(storeUrl)) {
    redirect('/onboarding?error=' + encodeURIComponent('Store URL must start with http:// or https://'));
  }

  await db().query(
    `UPDATE web_tenant
        SET display_name = COALESCE(NULLIF($2, ''), display_name),
            contact_name = COALESCE(NULLIF($3, ''), contact_name),
            store_url = COALESCE(NULLIF($4, ''), store_url),
            country = COALESCE(NULLIF($5, ''), country),
            phone = COALESCE(NULLIF($6, ''), phone),
            updated_at = now()
      WHERE tenant_key = $1`,
    [tenantKey, businessName, contactName, storeUrl, country, phone],
  );

  const subscription = await getOrStartSubscription(tenantKey);
  if (!canUseProduct(subscription.status)) {
    redirect('/billing?error=' + encodeURIComponent('Your trial has ended. Choose a plan to continue.'));
  }
  if (!canAccess(subscription, 'pricelens')) {
    redirect('/billing?error=' + encodeURIComponent(upgradeMessage('pricelens')));
  }
  const overrides = await db().query<{
    override_competitors: number | null;
    override_catalogue_rows: number | null;
  }>(
    `SELECT override_competitors, override_catalogue_rows FROM web_tenant WHERE tenant_key = $1`,
    [tenantKey],
  );
  const base = PRODUCT_PLANS[subscription.product][subscription.plan].limits;
  const plan = resolveLimits(
    { competitors: base.competitors ?? 0, catalogueRows: base.catalogueRows ?? 0 },
    {
    competitors: overrides.rows[0]?.override_competitors ?? null,
    catalogueRows: overrides.rows[0]?.override_catalogue_rows ?? null,
  });

  const uploaded = formData.get('catalogueFile');
  let csv = String(formData.get('catalogue') ?? '').trim();
  const competitorsRaw = String(formData.get('competitors') ?? '');

  if (uploaded instanceof File && uploaded.size > 0) {
    if (uploaded.size > 2_000_000) {
      redirect(
        '/onboarding?error=' +
          encodeURIComponent('That file is over 2 MB. Export a smaller catalogue or paste the rows.'),
      );
    }
    if (!uploaded.name.toLowerCase().endsWith('.csv')) {
      redirect(
        '/onboarding?error=' +
          encodeURIComponent('Upload a .csv file. Export your catalogue as CSV first.'),
      );
    }
    csv = (await uploaded.text()).trim();
  }

  if (!csv) {
    redirect(
      '/onboarding?error=' + encodeURIComponent('Upload a CSV file or paste the rows first.'),
    );
  }

  try {
    const competitors = parseCompetitors(competitorsRaw);

    if (competitors.length > plan.competitors) {
      redirect(
        '/onboarding?error=' +
          encodeURIComponent(
            `Your plan tracks ${plan.competitors} competitor pages; you entered ${competitors.length}.`,
          ),
      );
    }

    const rows = countCatalogueRows(csv);
    if (rows > plan.catalogueRows) {
      redirect(
        '/onboarding?error=' +
          encodeURIComponent(
            `Your plan holds ${plan.catalogueRows.toLocaleString('en-US')} catalogue products; this file has ${rows.toLocaleString('en-US')}.`,
          ),
      );
    }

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
