import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { signWebhookPayload } from "@jamsrpay/sdk";
import { openCheckout, processDelivery, validAmount } from "../src/lib/checkout.mjs";

test("USD amounts have at most two decimal places", () => {
  assert.ok(validAmount(12.01));
  for (const amount of [0, -1, NaN, Infinity, 0.001, "12", null]) {
    assert.equal(validAmount(amount), false);
  }
});

test("hosted checkout and signed payment reconciliation", async (t) => {
  const secret = "whsec_test_" + randomUUID();
  process.env.JAMSRPAY_WEBHOOK_SECRET = secret;
  process.env.JAMSRPAY_API_KEY = "apisec_test_" + randomUUID();
  const order = { id: "order", storeId: "store", intentId: "intent", amount: 12 };
  const money = { atomic: "12000000", decimals: 6, currency: "USDT" };
  const invoice = {
    id: "invoice", store_id: order.storeId, status: "PAID", asset_id: "USDT",
    payment_intent: { id: order.intentId, external_id: order.id },
    amounts: {
      pricing: { currency: "USD", atomic: "1200", decimals: 2 },
      payable: money, paid: money,
    },
  };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const { origin, pathname } = new URL(url);
    assert.equal(origin, "https://api-sandbox.jamsrpay.com");
    if (init.method === "POST") {
      assert.equal(pathname, "/v1/payment-intents");
      assert.equal(init.headers.get("Idempotency-Key"), "checkout-order");
      const body = JSON.parse(init.body);
      assert.equal(body.external_id, order.id);
      assert.equal(body.pricing_amount, "12.00");
      assert.equal(body.pricing_currency, "USD");
      return Response.json({ id: order.intentId, store_id: order.storeId,
        checkout_url: "https://example.test/checkout" });
    }
    assert.equal(pathname, "/v1/invoices/invoice");
    return Response.json(invoice);
  });
  const intent = await openCheckout(order);
  assert.equal(intent.checkoutUrl, "https://example.test/checkout");
  const rawBody = JSON.stringify({
    type: "invoice.paid",
    data: { invoice_id: invoice.id, store_id: order.storeId, paid_amount: money, status: "PAID" },
  });
  const headers = new Headers({
    "Webhook-Signature": await signWebhookPayload({ rawBody, secret }),
  });
  const saved = [];
  const deliver = (body = rawBody) => processDelivery(
    Buffer.from(body), headers, async () => order,
    async (_, id) => { saved.push(id); }
  );
  assert.equal(await deliver(rawBody + " "), 400);
  invoice.status = "CONFIRMING";
  assert.equal(await deliver(), 204);
  invoice.status = "PAID";
  invoice.additional_status = "MARKED_PAID";
  assert.equal(await deliver(), 204);
  delete invoice.additional_status;
  invoice.payment_intent.external_id = "other";
  assert.equal(await deliver(), 409);
  invoice.payment_intent.external_id = order.id;
  order.amount = 13;
  assert.equal(await deliver(), 409);
  order.amount = 12;
  invoice.amounts.paid = { ...money, atomic: "1000000" };
  assert.equal(await deliver(), 409);
  invoice.amounts.paid = money;
  assert.deepEqual(saved, []);
  assert.equal(await deliver(), 204);
  assert.deepEqual(saved, [invoice.id]);
});
