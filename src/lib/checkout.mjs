import { JamsrPay, constructWebhookEvent, JamsrPayWebhookError } from "@jamsrpay/sdk";

export function validAmount(amount) {
  return typeof amount === "number" && Number.isFinite(amount) &&
    amount > 0 && amount <= 99999999.99 && Number(amount.toFixed(2)) === amount;
}

/** @param {{id: string, amount: number}} order */
export async function openCheckout(order) {
  const apiKey = process.env.JAMSRPAY_API_KEY;
  if (!apiKey?.startsWith("apisec_test_")) throw new Error("Sandbox key required");
  if (!validAmount(order.amount)) throw new Error("Invalid USD amount");
  const client = new JamsrPay({ environment: "sandbox", apiKey });
  return client.paymentIntents.create({
    pricingAmount: order.amount.toFixed(2),
    pricingCurrency: "USD",
    externalId: order.id,
    paymentTitle: "Sandbox order " + order.id,
    redirectUrl: process.env.JAMSRPAY_REDIRECT_URL || undefined,
  }, { idempotencyKey: "checkout-" + order.id });
}

// Compare the original USD price at the precision supplied by the API.
function matchesPrice(price, amount) {
  if (price?.currency !== "USD" || !validAmount(amount)) return false;
  const cents = BigInt(amount.toFixed(2).replace(".", ""));
  return BigInt(price.atomic) * 100n === cents * 10n ** BigInt(price.decimals);
}

/**
 * @typedef {{id:string, amount:number, intentId:string|null, storeId:string|null}} Order
 * @param {Uint8Array} rawBody
 * @param {Headers} headers
 * @param {(intentId:string) => Promise<Order|null>} findOrder
 * @param {(order:Order, invoiceId:string) => Promise<void>} complete
 */
export async function processDelivery(rawBody, headers, findOrder, complete) {
  const secret = process.env.JAMSRPAY_WEBHOOK_SECRET;
  if (!secret?.startsWith("whsec_test_")) throw new Error("Sandbox secret required");
  let event;
  try {
    event = await constructWebhookEvent(rawBody, headers, secret);
  } catch (error) {
    if (error instanceof JamsrPayWebhookError) return 400;
    throw error;
  }
  if (event.type !== "invoice.paid") return 204;

  const client = new JamsrPay({ environment: "sandbox" });
  const invoice = await client.invoices.get(event.data.invoiceId);
  const intent = invoice.paymentIntent;
  if (!intent?.id || invoice.id !== event.data.invoiceId ||
      invoice.storeId !== event.data.storeId) return 400;
  const order = await findOrder(intent.id);
  // A store can also receive payments outside this demo.
  if (!order) return 204;
  if (order.storeId !== invoice.storeId || order.intentId !== intent.id ||
      order.id !== intent.externalId ||
      !matchesPrice(invoice.amounts?.pricing, order.amount)) return 409;

  // Leave partial, manual and excess payments pending for review.
  if (invoice.status !== "PAID" || invoice.additionalStatus) return 204;
  const { paid, payable } = invoice.amounts;
  if (!paid || !payable || paid.currency !== invoice.assetId ||
      payable.currency !== paid.currency || BigInt(payable.atomic) <= 0n ||
      BigInt(paid.atomic) * 10n ** BigInt(payable.decimals) !==
      BigInt(payable.atomic) * 10n ** BigInt(paid.decimals)) return 409;

  await complete(order, invoice.id);
  return 204;
}
