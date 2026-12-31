// Money flow for driver payouts:
//   customer charge (platform) -> transfer of the driver's share to their connected
//   account -> payout to their bank when they withdraw. The platform's commission
//   never leaves the platform account.
// Stripe and the service-role database client are passed in, so tests can fake them.

// deno-lint-ignore no-explicit-any
type Any = any;

export type SetupState = 'not_started' | 'incomplete' | 'action_required' | 'verifying' | 'ready';
export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed';

const CURRENCY = 'cad';
const DAY = 86_400_000;
/** A withdrawal still missing its Stripe id after this long was never created. */
const ORPHAN_AFTER_MS = 15 * 60_000;

/** Splits what Stripe actually collected into the platform's commission and the driver's share. */
export function splitCaptured(collectedCents: number, commissionRate: number) {
  const rate = Number.isFinite(commissionRate) && commissionRate >= 0 && commissionRate <= 1 ? commissionRate : 0.2;
  const platformFeeCents = Math.round(collectedCents * rate);
  return { platformFeeCents, driverCents: collectedCents - platformFeeCents };
}

export function payoutStatus(stripeStatus: string): PayoutStatus {
  if (stripeStatus === 'paid') return 'paid';
  if (stripeStatus === 'failed' || stripeStatus === 'canceled') return 'failed';
  return 'processing';
}

export function setupState(account: Any): SetupState {
  if (!account) return 'not_started';
  if (account.payouts_enabled && account.capabilities?.transfers === 'active') return 'ready';
  if (!account.details_submitted) return 'incomplete';
  const due = [...(account.requirements?.currently_due ?? []), ...(account.requirements?.past_due ?? [])];
  return due.length > 0 ? 'action_required' : 'verifying';
}

/**
 * Stripe replays a key's first answer, errors included, for at least a day. The time bucket
 * stops double submits while letting a later retry through.
 */
export const retryKey = (base: string, now = Date.now()) => `${base}-${Math.floor(now / 600_000)}`;

const chargeIdOf = (pi: Any): string | null =>
  typeof pi?.latest_charge === 'string' ? pi.latest_charge : pi?.latest_charge?.id ?? null;

/** True only when Stripe answered and refused, so nothing was created. */
export const isStripeRefusal = (e: Any) =>
  typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode < 500 && e.statusCode !== 409 && e.statusCode !== 429;

/** Captures a completed job's payment and records the driver's share, once. */
export async function releaseJobEarnings(stripe: Any, admin: Any, jobId: string) {
  const { data: job, error } = await admin
    .from('jobs')
    .select('id, driver_id, status, earnings_status, bookings:booking_id(customer_id, stripe_payment_intent_id)')
    .eq('id', jobId)
    .maybeSingle();
  if (error || !job) throw new Error('Job not found');
  if (job.status !== 'completed') throw new Error('Job must be completed before releasing earnings');
  if (job.earnings_status !== 'pending') return { alreadyReleased: true as const, driverId: job.driver_id };

  const piId = job.bookings?.stripe_payment_intent_id;
  if (!piId) throw new Error('Booking missing payment data');

  let pi = await stripe.paymentIntents.retrieve(piId, { expand: ['latest_charge'] });
  if (pi.metadata?.customer_id && pi.metadata.customer_id !== job.bookings.customer_id) {
    throw new Error('Payment does not belong to this booking');
  }
  if (pi.status === 'requires_capture') {
    pi = await stripe.paymentIntents.capture(piId, { expand: ['latest_charge'] });
  }
  if (pi.status !== 'succeeded') throw new Error(`Payment not collected (${pi.status})`);

  // Pay from what was collected, never from the booking's price, which is not proof of payment.
  const refunded = Number(pi.latest_charge?.amount_refunded ?? 0);
  const { data: config } = await admin.from('app_config').select('value').eq('key', 'platform_commission_rate').maybeSingle();
  const { platformFeeCents, driverCents } = splitCaptured(Number(pi.amount_received) - refunded, Number(config?.value ?? 0.2));
  if (driverCents <= 0) throw new Error('Nothing was collected for this job');

  const { error: recordError } = await admin.rpc('record_driver_earning', {
    _job_id: jobId,
    _kind: 'job',
    _amount: driverCents / 100,
    _payment_intent_id: piId,
    _charge_id: chargeIdOf(pi),
    _platform_fee: platformFeeCents / 100,
  });
  if (recordError) throw new Error(recordError.message);
  return { alreadyReleased: false as const, driverId: job.driver_id, platformFee: platformFeeCents / 100, driverEarnings: driverCents / 100 };
}

/** Moves every recorded share that is still on the platform to the driver's connected account. */
export async function sendDriverTransfers(stripe: Any, admin: Any, driverId: string, accountId: string) {
  const { data: rows, error } = await admin
    .from('driver_earning_entries')
    .select('id, job_id, kind, amount, stripe_payment_intent_id, stripe_charge_id')
    .eq('driver_id', driverId)
    .is('stripe_transfer_id', null)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);

  let failed = 0;
  for (const row of rows ?? []) {
    try {
      const group = `driver_earning_${row.id}`;
      // A transfer whose id was never saved must be adopted, not sent again.
      const existing = await stripe.transfers.list({ transfer_group: group, limit: 1 });
      const chargeId = row.stripe_charge_id ?? chargeIdOf(await stripe.paymentIntents.retrieve(row.stripe_payment_intent_id));
      const transfer = existing.data[0] ?? await stripe.transfers.create({
        amount: Math.round(Number(row.amount) * 100),
        currency: CURRENCY,
        destination: accountId,
        // Ties the share to the customer's own charge: it works before the charge settles,
        // and Stripe refuses to send out more than the customer paid.
        source_transaction: chargeId,
        transfer_group: group,
        metadata: { entry_id: row.id, job_id: row.job_id ?? '', driver_id: driverId, kind: row.kind },
      }, { idempotencyKey: retryKey(group) });

      await admin.from('driver_earning_entries')
        .update({ stripe_transfer_id: transfer.id, stripe_charge_id: chargeId })
        .eq('id', row.id);
      if (row.kind === 'job' && row.job_id) {
        await admin.from('jobs').update({ stripe_transfer_id: transfer.id }).eq('id', row.job_id);
      }
    } catch (e) {
      failed++;
      console.error('driver transfer failed', { entryId: row.id, message: (e as Error)?.message });
    }
  }
  return { failed };
}

async function applyPayoutStatus(admin: Any, row: Any, driverId: string, payout: Any) {
  const status = payoutStatus(payout.status);
  if (status === row.status && row.stripe_payout_id === payout.id) return;
  const reason = status === 'failed' ? payout.failure_message ?? payout.failure_code ?? 'Cancelled by Stripe' : null;
  const { data: changed } = await admin.from('driver_payouts')
    .update({
      status,
      stripe_payout_id: payout.id,
      failure_reason: reason,
      completed_at: status === 'processing' ? null : new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('status', row.status)
    .select('id');
  if (!changed?.length || (status !== 'paid' && status !== 'failed')) return;

  const amount = `CA$${Number(row.amount).toFixed(2)}`;
  await admin.from('notifications').insert({
    user_id: driverId,
    type: status === 'paid' ? 'payout_paid' : 'payout_failed',
    title: status === 'paid' ? 'Withdrawal paid' : 'Withdrawal failed',
    body: status === 'paid'
      ? `Your ${amount} withdrawal has been sent to your bank.`
      : `Your ${amount} withdrawal could not be paid and is back in your balance. Check your bank details in Wallet.`,
    data: { payout_id: row.id, amount: Number(row.amount) },
  });
}

/** Brings withdrawals in line with what Stripe says happened to them. */
export async function syncPayouts(stripe: Any, admin: Any, driverId: string, accountId: string, now = Date.now()) {
  // Stripe can still turn a paid payout into a failed one for some days, so recent ones are checked again.
  const { data: rows } = await admin
    .from('driver_payouts')
    .select('id, amount, status, stripe_payout_id, created_at, completed_at')
    .eq('driver_id', driverId)
    .in('status', ['pending', 'processing', 'paid'])
    .gte('created_at', new Date(now - 30 * DAY).toISOString());

  const open = (rows ?? []).filter((r: Any) =>
    r.status !== 'paid' || now - new Date(r.completed_at ?? r.created_at).getTime() < 10 * DAY);

  for (const row of open) {
    try {
      if (row.stripe_payout_id) {
        await applyPayoutStatus(admin, row, driverId, await stripe.payouts.retrieve(row.stripe_payout_id, {}, { stripeAccount: accountId }));
        continue;
      }
      // Stripe never answered when this was created: find it, or give the money back.
      const createdAt = new Date(row.created_at).getTime();
      const list = await stripe.payouts.list(
        { limit: 100, created: { gte: Math.floor(createdAt / 1000) - 60 } },
        { stripeAccount: accountId },
      );
      const match = list.data.find((p: Any) => p.metadata?.payout_id === row.id);
      if (match) await applyPayoutStatus(admin, row, driverId, match);
      else if (now - createdAt > ORPHAN_AFTER_MS) {
        await admin.from('driver_payouts')
          .update({ status: 'failed', failure_reason: 'Not received by Stripe', completed_at: new Date(now).toISOString() })
          .eq('id', row.id)
          .is('stripe_payout_id', null);
      }
    } catch (e) {
      console.error('payout sync failed', { payoutId: row.id, message: (e as Error)?.message });
    }
  }
}

const cents = (list: Any[] | undefined) =>
  (list ?? []).filter((b) => b.currency === CURRENCY).reduce((s, b) => s + Number(b.amount), 0);

/** What the driver's connected account can pay out right now, in cents. */
export async function withdrawableCents(stripe: Any, accountId: string) {
  const balance = await stripe.balance.retrieve({}, { stripeAccount: accountId });
  return Math.max(0, cents(balance.available));
}

export type WithdrawResult =
  | { ok: true; payoutId: string; status: PayoutStatus }
  | { ok: false; code: 'not_ready' | 'insufficient' | 'refused'; withdrawable?: number; message?: string };

/** Reserves the amount, then pays it from the driver's connected account to their bank. */
export async function withdraw(stripe: Any, admin: Any, driverId: string, accountId: string, amountCents: number): Promise<WithdrawResult> {
  const settled = await withdrawableCents(stripe, accountId);
  if (amountCents > settled) return { ok: false, code: 'not_ready', withdrawable: settled / 100 };

  const { data: payoutId, error } = await admin.rpc('reserve_driver_payout', { _driver_id: driverId, _amount: amountCents / 100 });
  if (error) {
    if (String(error.message).includes('Insufficient balance')) return { ok: false, code: 'insufficient' };
    throw new Error(error.message);
  }

  let payout: Any;
  try {
    payout = await stripe.payouts.create(
      { amount: amountCents, currency: CURRENCY, metadata: { payout_id: payoutId, driver_id: driverId } },
      { stripeAccount: accountId, idempotencyKey: `driver-payout-${payoutId}` },
    );
  } catch (e) {
    console.error('payout create failed', { payoutId, message: (e as Error)?.message });
    // No clear answer: keep the money reserved and let syncPayouts settle it.
    if (!isStripeRefusal(e)) return { ok: true, payoutId, status: 'pending' };
    await admin.from('driver_payouts')
      .update({ status: 'failed', failure_reason: (e as Error).message, completed_at: new Date().toISOString() })
      .eq('id', payoutId);
    return { ok: false, code: 'refused', message: (e as Error).message };
  }

  const status = payoutStatus(payout.status);
  await admin.from('driver_payouts').update({ stripe_payout_id: payout.id, status }).eq('id', payoutId);
  return { ok: true, payoutId, status };
}
