// Collects the held payment once a driver completes the trip. SwiftMuv keeps its commission;
// the driver's share is recorded and moved to their Stripe account when they have one.
import { z } from 'npm:zod@3';
import { adminClient, corsHeaders, getCaller, json, stripeClient } from '../_shared/driverRequest.ts';
import { releaseJobEarnings, sendDriverTransfers } from '../_shared/driverPayouts.ts';

const Body = z.object({ jobId: z.string().uuid() });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const caller = await getCaller(req);
    if (!caller) return json({ error: 'Unauthorized' }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'jobId required' }, 400);

    const admin = adminClient();
    const { data: job } = await admin.from('jobs').select('driver_id, status').eq('id', parsed.data.jobId).maybeSingle();
    if (!job) return json({ error: 'Job not found' }, 404);
    if (job.driver_id !== caller.id) return json({ error: 'Forbidden' }, 403);
    if (job.status !== 'completed') return json({ error: 'Job must be completed before releasing earnings' }, 400);

    const stripe = stripeClient();
    const result = await releaseJobEarnings(stripe, admin, parsed.data.jobId);

    // The share is recorded, so a failed move here is retried when the driver opens Wallet.
    try {
      const { data: profile } = await admin.from('driver_profiles').select('stripe_connect_id').eq('user_id', caller.id).maybeSingle();
      if (profile?.stripe_connect_id) await sendDriverTransfers(stripe, admin, caller.id, profile.stripe_connect_id);
    } catch (e) {
      console.error('transfer after release failed', e);
    }
    return json({ ok: true, ...result });
  } catch (err) {
    console.error('release-earnings error', err);
    return json({ error: err instanceof Error ? err.message : 'unknown' }, 500);
  }
});
