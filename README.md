# 💳 Stripe Checkout + Webhooks Demo

A **live, end-to-end payment integration**: a product page → Stripe Checkout → a verified `checkout.session.completed` webhook that provisions the account. Runs in **Stripe test mode** with a free key.

This is the canonical sales-engineer artifact: *"I was curious about your platform, so I built a working integration against your API."* It's also a **template** — the structure (server creates a session, redirects, then handles a signed webhook) is the same for almost any vendor, so fork it and point it at whatever company you're interviewing with.

Node.js + the official `stripe` SDK. One dependency.

![Stripe Checkout demo — the Acme Pro pricing card with a "Subscribe with Stripe" button and a test-mode note for the 4242 test card](docs/screenshot.png)

---

## Quick start

```bash
git clone https://github.com/srathish/stripe-checkout-demo
cd stripe-checkout-demo
npm install
node src/server.js            # runs in DEMO mode without a key
# → open http://localhost:4242
```

### Make it live (free, 2 minutes)

1. Grab a **test** secret key from the [Stripe dashboard](https://dashboard.stripe.com/test/apikeys) (`sk_test_…`).
2. Run with it:
   ```bash
   STRIPE_SECRET_KEY=sk_test_xxx node src/server.js
   ```
3. Click **Subscribe**, pay with the test card `4242 4242 4242 4242` (any future date / CVC).

### See the webhook fire

Use the [Stripe CLI](https://docs.stripe.com/stripe-cli) to forward events to your local server:

```bash
stripe listen --forward-to localhost:4242/webhook
# copy the printed whsec_... and restart with it:
STRIPE_SECRET_KEY=sk_test_xxx STRIPE_WEBHOOK_SECRET=whsec_xxx node src/server.js
```

Complete a test payment and watch `✅ Payment complete` print in your terminal — the signature is verified against the raw request body.

---

## How it works

```
 Product page ──POST /create-checkout-session──► server ──► Stripe API
      ▲                                                         │ session.url
      └──────────────── redirect to Stripe Checkout ◄──────────┘
                                  │ pays
                                  ▼
 Stripe ──POST /webhook (signed)──► server verifies signature ──► provision account
```

- [`src/server.js`](src/server.js) — creates Checkout Sessions, verifies + handles webhooks (no web framework, just Node `http` + the Stripe SDK)
- [`public/`](public/) — product, success, and cancel pages

## Fork it for another vendor

The shape is reusable. To turn this into, say, a Twilio or a Postman demo:
1. Swap the `stripe` SDK for the vendor's SDK / REST calls.
2. Replace `/create-checkout-session` with the vendor's primary action.
3. Keep the `/webhook` handler — verify their signature, react to their events.

That's the whole pattern behind most B2B SaaS integrations.

## License

MIT
