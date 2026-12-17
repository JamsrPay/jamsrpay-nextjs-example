ALTER TABLE "Transaction" ADD COLUMN "intentId" TEXT,
  ADD COLUMN "storeId" TEXT, ADD COLUMN "invoiceId" TEXT;
CREATE UNIQUE INDEX "Transaction_intentId_key" ON "Transaction"("intentId");
CREATE UNIQUE INDEX "Transaction_invoiceId_key" ON "Transaction"("invoiceId");
