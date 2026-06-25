#!/usr/bin/env node
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import Stripe from 'stripe';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PORT = process.env.PORT || 4242;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

const secretKey = process.env.STRIPE_SECRET_KEY;
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const stripe = secretKey ? new Stripe(secretKey) : null;

if (!stripe) {
  console.warn('\n⚠  STRIPE_SECRET_KEY is not set — running in DEMO mode.');
  console.warn('   Set a test key (sk_test_...) from https://dashboard.stripe.com/test/apikeys');
  console.warn('   to enable real Checkout sessions.\n');
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

function json(res, code, data) {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function page(res, file) {
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(await readFile(join(ROOT, 'public', file)));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, BASE_URL);

  if (req.method === 'GET' && url.pathname === '/') return page(res, 'index.html');
  if (req.method === 'GET' && url.pathname === '/success') return page(res, 'success.html');
  if (req.method === 'GET' && url.pathname === '/cancel') return page(res, 'cancel.html');

  // Create a Checkout Session and return its URL.
  if (req.method === 'POST' && url.pathname === '/create-checkout-session') {
    if (!stripe) {
      return json(res, 200, { demo: true, message: 'Demo mode — add STRIPE_SECRET_KEY to create a real session.' });
    }
    try {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: { name: 'Acme Pro — Annual Plan' },
              unit_amount: 49900, // $499.00
            },
            quantity: 1,
          },
        ],
        success_url: `${BASE_URL}/success`,
        cancel_url: `${BASE_URL}/cancel`,
      });
      return json(res, 200, { url: session.url });
    } catch (err) {
      return json(res, 500, { error: err.message });
    }
  }

  // Receive Stripe webhooks (verify the signature on the raw body).
  if (req.method === 'POST' && url.pathname === '/webhook') {
    const buf = await readBody(req);
    let event;
    try {
      if (stripe && webhookSecret) {
        event = stripe.webhooks.constructEvent(buf, req.headers['stripe-signature'], webhookSecret);
      } else {
        event = JSON.parse(buf.toString('utf8')); // unverified — demo only
      }
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return json(res, 400, { error: `Webhook Error: ${err.message}` });
    }

    switch (event.type) {
      case 'checkout.session.completed':
        console.log(`✅ Payment complete: ${event.data.object.id}`);
        // In a real integration you'd provision the account here.
        break;
      case 'payment_intent.payment_failed':
        console.log(`❌ Payment failed: ${event.data.object.id}`);
        break;
      default:
        console.log(`ℹ  Received event: ${event.type}`);
    }
    return json(res, 200, { received: true });
  }

  json(res, 404, { error: 'not found' });
});

server.listen(PORT, () => {
  console.log(`Stripe Checkout demo → ${BASE_URL}`);
  console.log(`Webhook endpoint     → ${BASE_URL}/webhook`);
});
