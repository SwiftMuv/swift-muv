// Pays a driver's withdrawal from their Stripe account to their bank.
// Refusals answer 200 with { error, code }, so every app version can show the message.
import { z } from 'npm:zod@3';
import { adminClient, corsHeaders, getCaller, json, stripeClient } from '../_shared/driverRequest.ts';
import { sendDriverTransfers, setupState, syncPayouts, withdraw } from '../_shared/driverPayouts.ts';

const Body = z.object({ amount: z.coerce.number().positive().max(100_000) });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: 'Unauthorized' }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'Invalid amount' }, 400);
    const amountCents = Math.round(parsed.data.amount * 100);
    if (amountCents < 1) return json({ error: 'Invalid amount' }, 400);

    const admin = adminClient();
    const { data: profile } = await admin.from('driver_profiles').select('stripe_connect_id').eq('user_id', caller.id).maybeSingle();
    const accountId = profile?.stripe_connect_id;
    if (!accountId) return json({ code: 'setup_required', error: 'Set up payouts in Wallet before you withdraw.' });

    const stripe = stripeClient();
    const state = setupState(await stripe.accounts.retrieve(accountId));
    if (state !== 'ready') return json({ code: 'setup_required', error: 'Finish your payout setup in Wallet before you withdraw.' });

    await sendDriverTransfers(stripe, admin, caller.id, accountId);
    await syncPayouts(stripe, admin, caller.id, accountId);
    const result = await withdraw(stripe, admin, caller.id, accountId, amountCents);

    if (!result.ok) {
      const error = result.code === 'not_ready'
        ? `Only CA$${(result.withdrawable ?? 0).toFixed(2)} can be withdrawn right now. The rest is still clearing.`
        : result.code === 'insufficient'
          ? 'That is more than your available balance.'
          : `Stripe could not send this withdrawal: ${result.message}`;
      return json({ code: result.code, withdrawable: result.withdrawable, error });
    }

    const amount = amountCents / 100;
    await admin.from('notifications').insert({
      user_id: caller.id,
      type: 'payout_requested',
      title: 'Withdrawal on its way',
      body: `Your CA$${amount.toFixed(2)} withdrawal is being sent to your bank.`,
      data: { payout_id: result.payoutId, amount },
    });
    return json({ ok: true, payoutId: result.payoutId, amount, status: result.status });
  } catch (err) {
    console.error('driver-withdraw error', err);
    return json({ error: err instanceof Error ? err.message : 'unknown' }, 500);
  }
});
