import { processDelivery } from "@/lib/checkout.mjs";
import prisma from "@/lib/prisma";

export function GET() {
  return Response.json({ message: "Listening for JamsrPay webhooks" });
}

export async function POST(request: Request) {
  try {
    const status = await processDelivery(
      new Uint8Array(await request.arrayBuffer()),
      request.headers,
      async (intentId) => prisma.transaction.findUnique({ where: { intentId } }),
      async (order, invoiceId) => {
        await prisma.transaction.updateMany({
          where: { id: order.id, status: "PENDING" },
          data: { status: "COMPLETED", invoiceId },
        });
      }
    );
    return new Response(null, { status });
  } catch {
    return new Response(null, { status: 500 });
  }
}
