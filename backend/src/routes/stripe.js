const express = require('express');
const db = require('../config/database');
const { decrypt } = require('../config/encryption');

const router = express.Router();

async function getStripeClient() {
  const { rows } = await db.query(
    "SELECT value, is_secret FROM platform_settings WHERE key = 'stripe_secret_key'"
  );
  if (!rows.length || !rows[0].value) {
    throw new Error('Stripe secret key not configured');
  }
  const key = rows[0].is_secret ? decrypt(rows[0].value) : rows[0].value;
  return require('stripe')(key);
}

async function getWebhookSecret() {
  const { rows } = await db.query(
    "SELECT value, is_secret FROM platform_settings WHERE key = 'stripe_webhook_secret'"
  );
  if (!rows.length || !rows[0].value) return null;
  return rows[0].is_secret ? decrypt(rows[0].value) : rows[0].value;
}

// POST /api/stripe/webhook  — Stripe sends events here
// Must use raw body — mounted before express.json() in app.js
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  let event;

  try {
    const stripe = await getStripeClient();
    const sig = req.headers['stripe-signature'];
    const webhookSecret = await getWebhookSecret();

    if (webhookSecret) {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } else {
      event = JSON.parse(req.body);
    }
  } catch (err) {
    console.error('Stripe webhook error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Deduplicate
  const { rows: existing } = await db.query(
    'SELECT id FROM stripe_events WHERE stripe_event_id = $1',
    [event.id]
  );
  if (existing.length > 0) return res.json({ received: true });

  await db.query(
    'INSERT INTO stripe_events (stripe_event_id, event_type, data) VALUES ($1, $2, $3)',
    [event.id, event.type, JSON.stringify(event.data)]
  );

  try {
    await handleStripeEvent(event);
    await db.query(
      'UPDATE stripe_events SET processed = TRUE WHERE stripe_event_id = $1',
      [event.id]
    );
  } catch (err) {
    await db.query(
      'UPDATE stripe_events SET error = $1 WHERE stripe_event_id = $2',
      [err.message, event.id]
    );
    console.error(`Stripe event ${event.type} processing error:`, err);
  }

  res.json({ received: true });
});

async function handleStripeEvent(event) {
  const obj = event.data.object;

  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const tier = getSubscriptionTier(obj);
      const status = mapStripeStatus(obj.status);
      await db.query(
        `UPDATE users SET
           subscription_tier = $1,
           subscription_status = $2,
           stripe_subscription_id = $3
         WHERE stripe_customer_id = $4`,
        [tier, status, obj.id, obj.customer]
      );
      break;
    }

    case 'customer.subscription.deleted': {
      await db.query(
        `UPDATE users SET subscription_status = 'cancelled' WHERE stripe_customer_id = $1`,
        [obj.customer]
      );
      break;
    }

    case 'invoice.payment_succeeded': {
      await db.query(
        `UPDATE users SET subscription_status = 'active' WHERE stripe_customer_id = $1`,
        [obj.customer]
      );
      break;
    }

    case 'invoice.payment_failed': {
      await db.query(
        `UPDATE users SET subscription_status = 'inactive' WHERE stripe_customer_id = $1`,
        [obj.customer]
      );
      break;
    }

    case 'customer.created': {
      // Link Stripe customer to user by email
      await db.query(
        `UPDATE users SET stripe_customer_id = $1 WHERE email = $2 AND stripe_customer_id IS NULL`,
        [obj.id, obj.email]
      );
      break;
    }
  }
}

function getSubscriptionTier(subscription) {
  // Match price ID to tier — prices stored in platform_settings
  const priceId = subscription.items?.data?.[0]?.price?.id;
  if (!priceId) return 'starter';
  // Will be resolved dynamically against platform_settings in a full implementation
  // For now use metadata or price nickname
  const name = (subscription.items?.data?.[0]?.price?.nickname || '').toLowerCase();
  if (name.includes('enterprise')) return 'enterprise';
  if (name.includes('professional') || name.includes('pro')) return 'professional';
  return 'starter';
}

function mapStripeStatus(stripeStatus) {
  const map = {
    active: 'active',
    trialing: 'trial',
    past_due: 'inactive',
    canceled: 'cancelled',
    incomplete: 'inactive',
    unpaid: 'inactive',
  };
  return map[stripeStatus] || 'inactive';
}

// POST /api/stripe/create-checkout  — create a Stripe Checkout session
router.post('/create-checkout', async (req, res, next) => {
  try {
    const jwt = require('jsonwebtoken');
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Not authenticated' });

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { tier } = req.body;
    const tierKey = `stripe_price_${tier}`;

    const { rows: priceRows } = await db.query(
      'SELECT value FROM platform_settings WHERE key = $1',
      [tierKey]
    );
    if (!priceRows.length || !priceRows[0].value) {
      return res.status(400).json({ error: `Stripe price for ${tier} not configured` });
    }

    const { rows: userRows } = await db.query(
      'SELECT email, stripe_customer_id FROM users WHERE id = $1',
      [decoded.userId]
    );
    const user = userRows[0];

    const stripe = await getStripeClient();

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceRows[0].value, quantity: 1 }],
      customer: user.stripe_customer_id || undefined,
      customer_email: !user.stripe_customer_id ? user.email : undefined,
      success_url: `${process.env.FRONTEND_URL}/dashboard?subscription=success`,
      cancel_url: `${process.env.FRONTEND_URL}/pricing?cancelled=true`,
      metadata: { userId: decoded.userId, tier },
    });

    res.json({ url: session.url });
  } catch (err) {
    next(err);
  }
});

// POST /api/stripe/create-portal  — Stripe customer portal for self-service billing
router.post('/create-portal', async (req, res, next) => {
  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
    const { rows } = await db.query('SELECT stripe_customer_id FROM users WHERE id = $1', [decoded.userId]);

    if (!rows[0]?.stripe_customer_id) {
      return res.status(400).json({ error: 'No Stripe customer found' });
    }

    const stripe = await getStripeClient();
    const session = await stripe.billingPortal.sessions.create({
      customer: rows[0].stripe_customer_id,
      return_url: `${process.env.FRONTEND_URL}/dashboard/settings`,
    });

    res.json({ url: session.url });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
