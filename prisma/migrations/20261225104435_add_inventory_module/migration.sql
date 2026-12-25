-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductVariantStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "WarehouseStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('OPENING', 'IN', 'OUT', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'TRANSFER_OUT', 'TRANSFER_IN', 'SALE', 'SALE_RETURN');

-- CreateEnum
CREATE TYPE "StockTransferStatus" AS ENUM ('DRAFT', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "categoryId" TEXT,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "baseUnit" VARCHAR(20) NOT NULL,
    "status" "ProductStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "barcode" VARCHAR(100),
    "attributes" JSONB,
    "sellingPrice" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "minStock" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "status" "ProductVariantStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warehouses" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(50),
    "address" TEXT,
    "description" TEXT,
    "status" "WarehouseStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_balances" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "onHand" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "sourceWarehouseId" TEXT NOT NULL,
    "destinationWarehouseId" TEXT NOT NULL,
    "referenceNumber" VARCHAR(100) NOT NULL,
    "status" "StockTransferStatus" NOT NULL DEFAULT 'DRAFT',
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_items" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "transferId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "transferItemId" TEXT,
    "type" "StockMovementType" NOT NULL,
    "quantityDelta" DECIMAL(18,3) NOT NULL,
    "balanceBefore" DECIMAL(18,3) NOT NULL,
    "balanceAfter" DECIMAL(18,3) NOT NULL,
    "referenceType" VARCHAR(50),
    "referenceId" VARCHAR(100),
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "categories_organizationId_deletedAt_idx" ON "categories"("organizationId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "categories_id_organizationId_key" ON "categories"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "categories_organizationId_name_key" ON "categories"("organizationId", "name");

-- CreateIndex
CREATE INDEX "products_organizationId_status_deletedAt_idx" ON "products"("organizationId", "status", "deletedAt");

-- CreateIndex
CREATE INDEX "products_organizationId_name_idx" ON "products"("organizationId", "name");

-- CreateIndex
CREATE INDEX "products_categoryId_organizationId_idx" ON "products"("categoryId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "products_id_organizationId_key" ON "products"("id", "organizationId");

-- CreateIndex
CREATE INDEX "product_variants_organizationId_productId_status_idx" ON "product_variants"("organizationId", "productId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_id_organizationId_key" ON "product_variants"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_organizationId_sku_key" ON "product_variants"("organizationId", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_organizationId_barcode_key" ON "product_variants"("organizationId", "barcode");

-- CreateIndex
CREATE INDEX "warehouses_organizationId_status_deletedAt_idx" ON "warehouses"("organizationId", "status", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_id_organizationId_key" ON "warehouses"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_organizationId_name_key" ON "warehouses"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "warehouses_organizationId_code_key" ON "warehouses"("organizationId", "code");

-- CreateIndex
CREATE INDEX "stock_balances_organizationId_variantId_idx" ON "stock_balances"("organizationId", "variantId");

-- CreateIndex
CREATE INDEX "stock_balances_organizationId_warehouseId_idx" ON "stock_balances"("organizationId", "warehouseId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_balances_organizationId_warehouseId_variantId_key" ON "stock_balances"("organizationId", "warehouseId", "variantId");

-- CreateIndex
CREATE INDEX "stock_transfers_organizationId_status_createdAt_idx" ON "stock_transfers"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_id_organizationId_key" ON "stock_transfers"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_organizationId_referenceNumber_key" ON "stock_transfers"("organizationId", "referenceNumber");

-- CreateIndex
CREATE INDEX "stock_transfer_items_organizationId_variantId_idx" ON "stock_transfer_items"("organizationId", "variantId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfer_items_id_organizationId_key" ON "stock_transfer_items"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfer_items_transferId_variantId_key" ON "stock_transfer_items"("transferId", "variantId");

-- CreateIndex
CREATE INDEX "stock_movements_organizationId_variantId_createdAt_idx" ON "stock_movements"("organizationId", "variantId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movements_organizationId_warehouseId_createdAt_idx" ON "stock_movements"("organizationId", "warehouseId", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movements_organizationId_type_createdAt_idx" ON "stock_movements"("organizationId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "stock_movements_transferItemId_idx" ON "stock_movements"("transferItemId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_id_organizationId_key" ON "stock_movements"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_organizationId_fkey" FOREIGN KEY ("categoryId", "organizationId") REFERENCES "categories"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_productId_organizationId_fkey" FOREIGN KEY ("productId", "organizationId") REFERENCES "products"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warehouses" ADD CONSTRAINT "warehouses_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_warehouseId_organizationId_fkey" FOREIGN KEY ("warehouseId", "organizationId") REFERENCES "warehouses"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_variantId_organizationId_fkey" FOREIGN KEY ("variantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_sourceWarehouseId_organizationId_fkey" FOREIGN KEY ("sourceWarehouseId", "organizationId") REFERENCES "warehouses"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_destinationWarehouseId_organizationId_fkey" FOREIGN KEY ("destinationWarehouseId", "organizationId") REFERENCES "warehouses"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_transferId_organizationId_fkey" FOREIGN KEY ("transferId", "organizationId") REFERENCES "stock_transfers"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_variantId_organizationId_fkey" FOREIGN KEY ("variantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouseId_organizationId_fkey" FOREIGN KEY ("warehouseId", "organizationId") REFERENCES "warehouses"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_variantId_organizationId_fkey" FOREIGN KEY ("variantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_transferItemId_organizationId_fkey" FOREIGN KEY ("transferItemId", "organizationId") REFERENCES "stock_transfer_items"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ================================
-- Custom PostgreSQL Constraints (Sprint 3: Inventory)
-- ================================

-- Selling price and minimum stock cannot be negative
ALTER TABLE "product_variants"
ADD CONSTRAINT "product_variants_sellingPrice_nonnegative"
CHECK ("sellingPrice" >= 0);

ALTER TABLE "product_variants"
ADD CONSTRAINT "product_variants_minStock_nonnegative"
CHECK ("minStock" >= 0);

-- At most one active default variant per product
CREATE UNIQUE INDEX "product_variants_one_default_per_product"
ON "product_variants" ("organizationId", "productId")
WHERE "isDefault" = true AND "deletedAt" IS NULL;

-- Stock balance cannot be negative (strict negative stock protection)
ALTER TABLE "stock_balances"
ADD CONSTRAINT "stock_balances_onHand_nonnegative"
CHECK ("onHand" >= 0);

-- Transfer item quantity must be strictly positive
ALTER TABLE "stock_transfer_items"
ADD CONSTRAINT "stock_transfer_items_quantity_positive"
CHECK ("quantity" > 0);

-- Source and destination warehouses must be different
ALTER TABLE "stock_transfers"
ADD CONSTRAINT "stock_transfers_different_warehouses"
CHECK ("sourceWarehouseId" <> "destinationWarehouseId");

-- Stock movement ledger consistency checks
ALTER TABLE "stock_movements"
ADD CONSTRAINT "stock_movements_balance_consistent"
CHECK ("balanceAfter" = "balanceBefore" + "quantityDelta");

ALTER TABLE "stock_movements"
ADD CONSTRAINT "stock_movements_delta_nonzero"
CHECK ("quantityDelta" <> 0);

ALTER TABLE "stock_movements"
ADD CONSTRAINT "stock_movements_type_sign"
CHECK (
  ("type" IN (
    'OPENING',
    'IN',
    'ADJUSTMENT_IN',
    'TRANSFER_IN',
    'SALE_RETURN'
  ) AND "quantityDelta" > 0)
  OR
  ("type" IN (
    'OUT',
    'ADJUSTMENT_OUT',
    'TRANSFER_OUT',
    'SALE'
  ) AND "quantityDelta" < 0)
);
