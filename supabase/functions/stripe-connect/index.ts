// A driver's Stripe payout account.
//   { action: 'status' } -> setup state, bank and what can be withdrawn now
//   { action: 'link' }   -> Stripe page to finish setup, or to change bank details once set up
import { z } from 'npm:zod@3';
import { safeOrigin, safeUrl } from '../_shared/pricing.ts';
import { adminClient, corsHeaders, getCaller, json, stripeClient } from '../_shared/driverRequest.ts';
import {
  releaseJobEarnings, retryKey, sendDriverTransfers, setupState, syncPayouts, withdrawableCents,
} from '../_shared/driverPayouts.ts';

const Body = z.object({
  action: z.enum(['status', 'link']).default('link'),
  returnUrl: z.string().max(500).optional(),
  refreshUrl: z.string().max(500).optional(),
});

type StripeClient = ReturnType<typeof stripeClient>;
type Admin = ReturnType<typeof adminClient>;

async function createAccount(stripe: StripeClient, admin: Admin, driverId: string, email?: string): Promise<string> {
  const params = {
    type: 'express' as const,
    country: 'CA',
    email,
    business_profile: { mcc: '4214', url: 'https://swiftmuv.com', product_description: 'Moving and delivery services through SwiftMuv' },
    // Money leaves for the bank only when the driver asks for it in the app.
    settings: { payouts: { schedule: { interval: 'manual' as const } } },
    metadata: { driver_id: driverId },
  };
  let account;
  try {
    account = await stripe.accounts.create(
      { ...params, capabilities: { transfers: { requested: true } } },
      { idempotencyKey: retryKey(`driver-account-${driverId}`) },
    );
  } catch (e) {
    // Some country pairs refuse transfers unless card payments are requested with them.
    if (!String((e as Error)?.message).includes('card_payments')) throw e;
    account = await stripe.accounts.create(
      { ...params, capabilities: { transfers: { requested: true }, card_payments: { requested: true } } },
      { idempotencyKey: retryKey(`driver-account-cards-${driverId}`) },
    );
  }

  const { error } = await admin.from('driver_profiles')
    .update({ stripe_connect_id: account.id })
    .eq('user_id', driverId)
    .is('stripe_connect_id', null);
  if (error) throw new Error(error.message);
  // A second tap may have saved its account first; that one is the driver's.
  const { data } = await admin.from('driver_profiles').select('stripe_connect_id').eq('user_id', driverId).maybeSingle();
  if (!data?.stripe_connect_id) throw new Error('Payout account could not be saved');
  return data.stripe_connect_id;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: 'Unauthorized' }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

    const admin = adminClient();
    const { data: profile } = await admin.from('driver_profiles').select('stripe_connect_id').eq('user_id', caller.id).maybeSingle();
    if (!profile) return json({ error: 'Only drivers have a payout account' }, 403);

    const stripe = stripeClient();
    let accountId: string | null = profile.stripe_connect_id;

    if (parsed.data.action === 'link') {
      accountId ??= await createAccount(stripe, admin, caller.id, caller.email);
      const state = setupState(await stripe.accounts.retrieve(accountId));
      if (state === 'ready' || state === 'verifying') {
        return json({ url: (await stripe.accounts.createLoginLink(accountId)).url });
      }
      const origin = safeOrigin(req);
      const link = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: safeUrl(parsed.data.refreshUrl, `${origin}/payout-setup`),
        return_url: safeUrl(parsed.data.returnUrl, `${origin}/payout-setup`),
        type: 'account_onboarding',
      });
      return json({ url: link.url });
    }

    // Collect payments the phone never got to release, for example when it lost signal at drop-off.
    const { data: unreleased } = await admin.from('jobs').select('id')
      .eq('driver_id', caller.id).eq('status', 'completed').eq('earnings_status', 'pending').limit(20);
    for (const job of unreleased ?? []) {
      try { await releaseJobEarnings(stripe, admin, job.id); }
      catch (e) { console.error('release retry failed', { jobId: job.id, message: (e as Error)?.message }); }
    }

    if (!accountId) return json({ state: 'not_started', bank: null, withdrawable: 0 });

    const account = await stripe.accounts.retrieve(accountId);
    const state = setupState(account);
    if (account.capabilities?.transfers === 'active') await sendDriverTransfers(stripe, admin, caller.id, accountId);
    await syncPayouts(stripe, admin, caller.id, accountId);

    const banks = account.external_accounts?.data ?? [];
    const bank = banks.find((b) => b.default_for_currency) ?? banks[0];
    return json({
      state,
      bank: bank ? { name: bank.object === 'bank_account' ? bank.bank_name ?? '' : bank.brand, last4: bank.last4 } : null,
      withdrawable: state === 'ready' ? (await withdrawableCents(stripe, accountId)) / 100 : 0,
    });
  } catch (err) {
    console.error('stripe-connect error', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
