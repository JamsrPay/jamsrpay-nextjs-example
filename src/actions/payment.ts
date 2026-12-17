"use server";

import { openCheckout, validAmount } from "@/lib/checkout.mjs";
import prisma from "@/lib/prisma";
import { CreatePaymentFormValues } from "@/types";
import { paymentSchema } from "@/validation/payment";

export async function createPayment(data: CreatePaymentFormValues) {
  const parsed = paymentSchema.safeParse(data);
  if (!parsed.success || !validAmount(parsed.data.amount)) {
    return { success: false, message: "Enter a USD amount with up to two decimals." } as const;
  }
  try {
    const order = await prisma.transaction.create({ data: parsed.data });
    const intent = await openCheckout(order);
    await prisma.transaction.update({
      where: { id: order.id },
      data: { storeId: intent.storeId, intentId: intent.id },
    });
    return { success: true, paymentUrl: intent.checkoutUrl } as const;
  } catch {
    return { success: false, message: "Could not open sandbox checkout." } as const;
  }
}
