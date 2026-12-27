-- CreateTable
CREATE TABLE "inventory_idempotency_keys" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "key" VARCHAR(255) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "operationType" VARCHAR(50) NOT NULL,
    "responsePayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_idempotency_keys_organizationId_createdAt_idx" ON "inventory_idempotency_keys"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_idempotency_keys_organizationId_key_key" ON "inventory_idempotency_keys"("organizationId", "key");

-- AddForeignKey
ALTER TABLE "inventory_idempotency_keys" ADD CONSTRAINT "inventory_idempotency_keys_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ================================
-- Stock Movement Ledger Immutability Trigger
-- ================================

CREATE OR REPLACE FUNCTION prevent_stock_movement_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION
    'Stock movements are immutable and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER stock_movements_immutable
BEFORE UPDATE OR DELETE
ON "stock_movements"
FOR EACH ROW
EXECUTE FUNCTION prevent_stock_movement_mutation();
