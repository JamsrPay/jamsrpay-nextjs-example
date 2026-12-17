# JamsrPay checkout with Next.js

Use a Next.js server action to create a hosted checkout and Prisma to record verified payments in PostgreSQL. This sandbox example uses the [official JavaScript SDK](https://github.com/JamsrPay/sdks/tree/main/packages/typescript).

[Developer guides](https://docs.jamsrpay.com/integrations) · [Sandbox dashboard](https://sandbox.jamsrpay.com/) · [API reference](https://docs.jamsrpay.com/api/overview) · [Source guide](#source-guide)

## How it works

1. **Create an order.** The server saves a `PENDING` order and sends its ID and USD price to JamsrPay.
2. **Open checkout.** The customer chooses a cryptocurrency and network, then pays the invoice on JamsrPay.
3. **Verify payment.** The server verifies the signed `invoice.paid` event, retrieves the invoice, and checks the store, intent, order ID, price, and crypto amounts before updating the order once.

> [!IMPORTANT]
> Use only test funds. This demo accepts user-entered amounts and shows transactions without authentication. Keep it private. For a storefront, calculate prices on the server and restrict order access to the customer who placed the order.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 and [pnpm](https://pnpm.io/installation) 10.
- [Docker Compose](https://docs.docker.com/compose/) for the included PostgreSQL service, or a dedicated PostgreSQL database.
- A [JamsrPay sandbox store](https://docs.jamsrpay.com/onboarding) with an [enabled test network](https://docs.jamsrpay.com/accepted-currencies).
- A public HTTPS endpoint for webhooks. The local example below uses [ngrok](https://ngrok.com/download).

## Install and run the tests

```sh
git clone https://github.com/JamsrPay/jamsrpay-nextjs-example.git
cd jamsrpay-nextjs-example
pnpm install --frozen-lockfile
cp -n .env.example .env
node --test test/*.mjs
```

The tests use simulated API responses and signed payloads. You can run them before configuring credentials or starting the database.

## Configure the sandbox

Edit `.env` using the [environment template](.env.example). Keep both secrets on the server and out of version control.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. The default matches [compose.yaml](compose.yaml) on port `15432`. |
| `JAMSRPAY_API_KEY` | [Create a sandbox API key](https://docs.jamsrpay.com/api-keys) for your store. |
| `JAMSRPAY_WEBHOOK_SECRET` | Signing secret from the webhook you register below. |
| `JAMSRPAY_REDIRECT_URL` | Optional HTTPS return URL for your app’s `/transactions` page. Leave blank for local testing. |

### Register the webhook

To use ngrok, save the following as `webhook.yml` in a separate working directory. This [traffic policy](https://ngrok.com/docs/traffic-policy/actions/custom-response) blocks other paths and methods.

```yaml
on_http_request:
  - expressions:
      - "req.url.path != '/api/webhooks' || req.method != 'POST'"
    actions:
      - type: custom-response
        config:
          status_code: 404
          body: "Not found"
```

Start the authenticated ngrok agent in that directory and leave it running.

```sh
ngrok http 3000 --traffic-policy-file webhook.yml
```

1. Copy the forwarding HTTPS origin and append `/api/webhooks`. For example, `https://your-domain.ngrok.app/api/webhooks`.
2. [Create a webhook](https://docs.jamsrpay.com/webhook-setup) in the same sandbox store, enter the full URL, and select `invoice.paid`.
3. Copy the webhook signing secret into `JAMSRPAY_WEBHOOK_SECRET`. Restart the server whenever you change `.env`.

## Run the application

### Start PostgreSQL

From the project root, start the included database and wait until it is ready. Skip this command if you use your own PostgreSQL database.

```sh
docker compose up -d --wait postgres
```

### Apply migrations and start Next.js

Check that `DATABASE_URL` points to your development database. The checkout migration adds optional store, payment intent, and invoice IDs to existing transactions.

```sh
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm dev
```

## Make a test payment

1. Open [the payment form](http://localhost:3000) and submit **12 USD**.
2. Choose an enabled test asset and network. [Send the exact amount](https://docs.jamsrpay.com/test-payment) displayed on the invoice. If you use TRON Nile, the [Nile faucet](https://nileex.io/join/getJoinPage) provides test TRX. Check that you also have the token requested by the invoice.
3. Refresh [Transactions](http://localhost:3000/transactions). Expect `COMPLETED` after the server verifies a fully paid invoice with no additional status. A browser redirect alone leaves the order unchanged.

### If an order stays pending

| What you see | What to check |
| --- | --- |
| No webhook arrives | Check the forwarding URL, route, and `invoice.paid` subscription. Update the dashboard if the tunnel URL changes. |
| The webhook returns `400` | Check the signing secret and ensure middleware preserves the raw request body. |
| The webhook returns `409` | [Compare the invoice](https://docs.jamsrpay.com/payment-verification) with the saved order and payment amounts. |
| A partial, expired, manual, or excess payment | Review the [invoice status](https://docs.jamsrpay.com/lifecycle). These cases stay pending in this demo. |

The demo has no background reconciliation worker. Investigate missed events before requesting another payment.

## Source guide

| File | What to look for |
| --- | --- |
| [Server action](src/actions/payment.ts) | Create the order and save the payment intent and store IDs. |
| [Webhook route](src/app/api/webhooks/route.ts) | Read the signed bytes and update a pending order with Prisma. |
| [Database schema](prisma/schema.prisma) | Inspect the order fields and unique identifiers. |
| [JamsrPay integration](src/lib/checkout.mjs) | SDK setup, idempotency keys, signature verification, and amount checks. |
| [Checkout tests](test/checkout.test.mjs) | Valid payments, changed payloads, and mismatched orders. |

## Support

[Open a GitHub issue](https://github.com/JamsrPay/jamsrpay-nextjs-example/issues) with the steps to reproduce the problem and your Node.js version. Remove secrets, checkout URLs, and customer details from logs and screenshots.
