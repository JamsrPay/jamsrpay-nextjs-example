# JamsrPay hosted checkout with Next.js

Create a USD order with a Next.js server action, send the customer to JamsrPay, and record verified payments with Prisma and PostgreSQL.

## Run locally

Use Node.js 22, pnpm 10, and Docker Compose. Run these commands from the project root.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d postgres
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm dev
```

Wait for PostgreSQL to accept connections before running migrations. The included migration adds nullable identifiers so existing rows remain readable. Use a dedicated local database. The example credentials in `.env.example` match `compose.yaml`.

Open [localhost:3000](http://localhost:3000). The server action in `src/actions/payment.ts` saves the intent and store IDs before the browser opens checkout. The webhook route in `src/app/api/webhooks/route.ts` reads the original request bytes.

## Configure the sandbox

1. [Enable a test payment method](https://docs.jamsrpay.com/accepted-currencies) and [create an API key](https://docs.jamsrpay.com/api-keys). Set `JAMSRPAY_API_KEY` in `.env`.
2. Forward **only** `/api/webhooks` to port 3000 through a public HTTPS endpoint. [Register that URL](https://docs.jamsrpay.com/webhook-setup) for `invoice.paid`. Set `JAMSRPAY_WEBHOOK_SECRET` to its signing secret.
3. Optionally set `JAMSRPAY_REDIRECT_URL` to an HTTPS URL for your app’s `/transactions` page. Restart the server after changing the environment.

Keep both secrets on the server. This sandbox demo accepts user-entered amounts and lists transactions without authentication. Keep it private. In a storefront, calculate prices from your catalog and restrict access to each customer’s orders.

## Test the payment flow

Enter **12 USD** and submit the form. [Pay the invoice](https://docs.jamsrpay.com/test-payment) using only test funds on the selected network. Refresh **Transactions** to see the result.

- `PENDING` is the initial local order state. A browser redirect never completes an order.
- The [official SDK](https://github.com/JamsrPay/sdks/tree/main/packages/typescript) verifies the webhook signature and retrieves the invoice. The app checks the store, intent, order reference, USD price, and cryptocurrency amounts.
- Only a fully paid invoice without an additional status moves the order to `COMPLETED`. A conditional database update prevents repeat completion. Expired, partial, manual, and excess payments stay pending for review in this demo.

If an order stays pending, check your webhook URL and signing secret, then [compare the invoice with the order](https://docs.jamsrpay.com/payment-verification). The demo has no background reconciliation worker.

Run `node --test test/*.mjs` in the project root to test checkout and signature verification with simulated API responses.
