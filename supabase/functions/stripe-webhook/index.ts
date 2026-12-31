// Stripe webhook → creates the booking row only after a successful checkout.
// Listens for `checkout.session.completed`.
import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17';
import { sendDriverTransfers } from '../_shared/driverPayouts.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const reassemble = (meta: Record<string, string>): unknown | null => {
  const count = Number(meta.payload_count ?? 0);
  if (!count) return null;
  let s = '';
  for (let i = 0; i < count; i++) s += meta[`p${i}`] ?? '';
  try { return JSON.parse(s); } catch { return null; }
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders });

  const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!stripeKey || !webhookSecret) {
    console.error('stripe-webhook missing secrets');
    return new Response('Misconfigured', { status: 500, headers: corsHeaders });
  }

  const stripe = new Stripe(stripeKey, { apiVersion: '2024-11-20.acacia' });
  const signature = req.headers.get('stripe-signature');
  if (!signature) return new Response('Missing signature', { status: 400, headers: corsHeaders });

  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, webhookSecret);
  } catch (e) {
    console.error('stripe-webhook signature verification failed', e);
    return new Response('Bad signature', { status: 400, headers: corsHeaders });
  }

  if (event.type !== 'checkout.session.completed') {
    return new Response(JSON.stringify({ received: true, ignored: event.type }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const meta = (session.metadata ?? {}) as Record<string, string>;

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  // ---- Tip flow: 100% of the tip goes to the driver ----
  if (meta.kind === 'swiftmuv_tip') {
    const reply = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify({ received: true, ...body }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
    const tipPi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
    const amount = Number(session.amount_total ?? 0) / 100;
    if (!meta.job_id || !tipPi || amount <= 0) return reply({ ignored: 'tip_missing_meta' });
    if (session.payment_status !== 'paid') return reply({ ignored: 'tip_unpaid' });

    // Recorded once per payment, so a repeated delivery never adds the tip twice.
    const { data: recorded, error: tipError } = await admin.rpc('record_driver_earning', {
      _job_id: meta.job_id, _kind: 'tip', _amount: amount, _payment_intent_id: tipPi, _charge_id: null,
    });
    if (tipError) {
      console.error('tip record failed', tipError);
      return reply({ error: 'tip_not_recorded' }, 500);
    }

    // If the driver has no payout account yet, the tip moves once they set one up.
    try {
      const { data: job } = await admin.from('jobs').select('driver_id').eq('id', meta.job_id).maybeSingle();
      const { data: driverProfile } = await admin.from('driver_profiles')
        .select('stripe_connect_id').eq('user_id', job?.driver_id).maybeSingle();
      if (job && driverProfile?.stripe_connect_id) {
        await sendDriverTransfers(stripe, admin, job.driver_id, driverProfile.stripe_connect_id);
      }
    } catch (e) {
      console.error('tip transfer failed', e);
    }
    return reply({ tip: { amount, recorded } });
  }

  if (meta.kind !== 'swiftmuv_booking') {
    return new Response(JSON.stringify({ received: true, ignored: 'not_swiftmuv' }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const payload = reassemble(meta) as Record<string, unknown> | null;
  if (!payload) {
    console.error('stripe-webhook could not reassemble payload', { sessionId: session.id });
    return new Response('Bad payload', { status: 400, headers: corsHeaders });
  }

  const piId = typeof session.payment_intent === 'string'
    ? session.payment_intent
    : session.payment_intent?.id ?? null;

  // Idempotency: ignore if we already created a booking for this PI.
  if (piId) {
    const { data: existing } = await admin
      .from('bookings')
      .select('id')
      .eq('stripe_payment_intent_id', piId)
      .limit(1)
      .maybeSingle();
    if (existing) {
      return new Response(JSON.stringify({ received: true, booking_id: existing.id }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  }

  const customerId = (payload.customer_id as string) || meta.customer_id;
  if (!customerId) return new Response('Missing customer_id', { status: 400, headers: corsHeaders });

  const insertRow: Record<string, unknown> = {
    customer_id: customerId,
    pickup_address: payload.pickup_address ?? '',
    dropoff_address: payload.dropoff_address ?? '',
    move_size: payload.move_size ?? 'medium',
    move_type: payload.move_type ?? 'local',
    distance_km: payload.distance_km ?? 0,
    items: payload.items ?? [],
    crew_count: payload.crew_count ?? 0,
    vehicle_category: payload.vehicle_category ?? null,
    pickup_lat: payload.pickup_lat ?? null,
    pickup_lng: payload.pickup_lng ?? null,
    dropoff_lat: payload.dropoff_lat ?? null,
    dropoff_lng: payload.dropoff_lng ?? null,
    scheduled_at: payload.scheduled_at ?? null,
    stripe_payment_intent_id: piId,
    status: 'pending',
  };

  // Preserve the vehicle the customer picked and the total they confirmed.
  if (typeof payload.recommended_vehicle === 'string' && payload.recommended_vehicle) {
    insertRow.recommended_vehicle = payload.recommended_vehicle;
  }
  if (Number(payload.total_price) > 0) insertRow.total_price = Number(payload.total_price);

  const { data: inserted, error } = await admin
    .from('bookings')
    .insert(insertRow)
    .select('id')
    .single();

  if (error) {
    console.error('stripe-webhook insert failed', error);
    return new Response('Insert failed', { status: 500, headers: corsHeaders });
  }

  // Count the promo code use now that the booking exists.
  const promoCode = typeof payload.promo_code === 'string' && payload.promo_code
    ? (payload.promo_code as string).toUpperCase()
    : null;
  if (promoCode) {
    const { data: promo } = await admin
      .from('promo_codes')
      .select('id, uses_count')
      .eq('code', promoCode)
      .maybeSingle();
    if (promo) {
      await admin
        .from('promo_codes')
        .update({ uses_count: (promo.uses_count ?? 0) + 1 })
        .eq('id', promo.id);
    }
  }

  return new Response(JSON.stringify({ received: true, booking_id: inserted.id }), {
    status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
