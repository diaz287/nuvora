export type ProductStatus = "ACTIVE" | "ARCHIVED";
export type ProductVariantStatus = "ACTIVE" | "ARCHIVED";
export type WarehouseStatus = "ACTIVE" | "INACTIVE";
export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
export type StockAlertStatus = "LOW_STOCK" | "OUT_OF_STOCK";
export type StockTransferStatus = "DRAFT" | "COMPLETED" | "CANCELLED";
export type ReconciliationStatus = "MATCH" | "MISMATCH";

export type StockMovementType =
  | "OPENING"
  | "IN"
  | "OUT"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "SALE"
  | "SALE_RETURN";

export interface InventoryPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: InventoryPagination;
}

export interface InventoryUserSummary {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string | null;
}

export interface InventoryWarehouseSummaryRef {
  id: string;
  name: string;
  code: string | null;
  status?: WarehouseStatus;
}

export interface InventoryProductSummaryRef {
  id: string;
  name: string;
  baseUnit: string;
  status?: ProductStatus;
}

export interface InventoryVariantSummaryRef {
  id: string;
  name: string;
  sku: string;
  barcode?: string | null;
  status?: ProductVariantStatus;
}

// ==========================================
// Overview (Fase 3.5)
// ==========================================

export interface InventoryOverview {
  totalProducts: number;
  totalVariants: number;
  totalStock: string;
  totalWarehouses: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface StockAlertItem {
  productId: string;
  productName: string;
  baseUnit: string;
  variantId: string;
  variantName: string;
  sku: string;
  minStock: string;
  totalOnHand: string;
  warehouseOnHand?: string;
  status: StockAlertStatus;
}

export interface StockAlertsQueryParams {
  status?: StockAlertStatus | "";
  warehouseId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface RecentMovementItem {
  id: string;
  type: StockMovementType;
  quantityDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdAt: string;
  createdBy: InventoryUserSummary;
  warehouse: InventoryWarehouseSummaryRef;
  variant: InventoryVariantSummaryRef;
  product: InventoryProductSummaryRef;
}

export interface RecentMovementsQueryParams {
  page?: number;
  limit?: number;
}

export interface WarehouseSummaryItem {
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string | null;
  status: WarehouseStatus;
  variantCountWithStock: number;
  trackedVariantCount: number;
  zeroBalanceVariantCount: number;
  totalOnHand: string;
}

export interface WarehouseSummaryResponse {
  items: WarehouseSummaryItem[];
  thresholdNote: string;
}

// ==========================================
// Categories & Warehouses (Fase 3.2A)
// ==========================================

export interface Category {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  _count?: {
    products: number;
  };
}

export interface CategoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  includeArchived?: boolean;
  sort?: "name" | "createdAt" | "updatedAt";
  order?: "asc" | "desc";
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string | null;
}

export interface Warehouse {
  id: string;
  organizationId: string;
  name: string;
  code: string | null;
  address: string | null;
  description: string | null;
  status: WarehouseStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface WarehouseQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: WarehouseStatus | "";
  includeArchived?: boolean;
  sort?: "name" | "code" | "status" | "createdAt";
  order?: "asc" | "desc";
}

export interface CreateWarehousePayload {
  name: string;
  code?: string;
  address?: string;
  description?: string;
  status?: WarehouseStatus;
}

export interface UpdateWarehousePayload {
  name?: string;
  code?: string | null;
  address?: string | null;
  description?: string | null;
  status?: WarehouseStatus;
}

// ==========================================
// Products & Variants (Fase 3.2B)
// ==========================================

export interface ProductVariant {
  id: string;
  organizationId: string;
  productId: string;
  name: string;
  sku: string;
  barcode: string | null;
  attributes: Record<string, unknown> | null;
  sellingPrice: string;
  minStock: string;
  isDefault: boolean;
  status: ProductVariantStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Product {
  id: string;
  organizationId: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  baseUnit: string;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  category: { id: string; name: string } | null;
  variants: ProductVariant[];
}

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: ProductStatus | "";
  includeArchived?: boolean;
  sort?: "name" | "createdAt" | "updatedAt" | "status";
  order?: "asc" | "desc";
}

export interface CreateProductVariantPayload {
  name: string;
  sku: string;
  barcode?: string | null;
  attributes?: Record<string, unknown> | null;
  sellingPrice?: string;
  minStock?: string;
  isDefault?: boolean;
  status?: ProductVariantStatus;
}

export interface UpdateProductVariantPayload {
  name?: string;
  sku?: string;
  barcode?: string | null;
  attributes?: Record<string, unknown> | null;
  sellingPrice?: string;
  minStock?: string;
  isDefault?: boolean;
  status?: ProductVariantStatus;
}

export interface CreateProductPayload {
  name: string;
  description?: string | null;
  baseUnit: string;
  categoryId?: string | null;
  status?: ProductStatus;
  variants: CreateProductVariantPayload[];
}

export interface UpdateProductPayload {
  name?: string;
  description?: string | null;
  baseUnit?: string;
  categoryId?: string | null;
  status?: ProductStatus;
}

// ==========================================
// Stock Balances & Operations (Fase 3.3B)
// ==========================================

export interface StockBalanceItem {
  id: string;
  organizationId: string;
  warehouseId: string;
  variantId: string;
  onHand: string;
  updatedAt: string;
  warehouse: InventoryWarehouseSummaryRef;
  variant: {
    id: string;
    name: string;
    sku: string;
    barcode: string | null;
    minStock: string;
    sellingPrice: string;
    status: ProductVariantStatus;
    product: InventoryProductSummaryRef;
  };
}

export interface VariantBalanceDetail {
  variant: {
    id: string;
    name: string;
    sku: string;
    barcode: string | null;
    minStock: string;
    sellingPrice: string;
    isDefault: boolean;
    status: ProductVariantStatus;
    product: InventoryProductSummaryRef;
  };
  totalOnHand: string;
  activeWarehouseOnHand: string;
  stockStatus: StockStatus;
  balances: Array<{
    id: string;
    warehouseId: string;
    warehouse: InventoryWarehouseSummaryRef;
    onHand: string;
    updatedAt: string;
  }>;
}

export interface StockBalanceQueryParams {
  page?: number;
  limit?: number;
  warehouseId?: string;
  variantId?: string;
  productId?: string;
  search?: string;
  sort?: "onHand" | "updatedAt";
  order?: "asc" | "desc";
}

export interface StockOperationPayload {
  warehouseId: string;
  variantId: string;
  quantity: string;
  referenceType?: string;
  referenceId?: string;
  note?: string;
}

export interface StockAdjustmentPayload {
  warehouseId: string;
  variantId: string;
  quantity: string;
  referenceType?: string;
  referenceId?: string;
  note: string;
}

export interface AppliedMovementSummary {
  id: string;
  organizationId: string;
  warehouseId: string;
  variantId: string;
  transferItemId: string | null;
  type: StockMovementType;
  quantityDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdById: string;
  createdAt: string;
}

export interface UpdatedBalanceSummary {
  id: string;
  organizationId: string;
  warehouseId: string;
  variantId: string;
  onHand: string;
}

export interface StockOperationResponse {
  movement: AppliedMovementSummary;
  balance: UpdatedBalanceSummary;
  replayed: boolean;
}

// ==========================================
// Movement History (Fase 3.3C)
// ==========================================

export interface StockMovementTransferRef {
  itemId: string;
  quantity: string;
  id: string;
  referenceNumber: string;
  status: StockTransferStatus;
  completedAt: string | null;
  sourceWarehouse: InventoryWarehouseSummaryRef;
  destinationWarehouse: InventoryWarehouseSummaryRef;
}

export interface StockMovementItem {
  id: string;
  organizationId: string;
  warehouseId: string;
  variantId: string;
  transferItemId: string | null;
  type: StockMovementType;
  quantityDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdById: string;
  createdAt: string;
  warehouse: InventoryWarehouseSummaryRef;
  variant: InventoryVariantSummaryRef & {
    product: InventoryProductSummaryRef;
  };
  createdBy: InventoryUserSummary;
  transfer: StockMovementTransferRef | null;
}

export interface MovementQueryParams {
  page?: number;
  limit?: number;
  warehouseId?: string;
  variantId?: string;
  productId?: string;
  type?: StockMovementType | "";
  referenceType?: string;
  referenceId?: string;
  createdById?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sort?: "createdAt" | "type" | "quantityDelta" | "balanceAfter";
  order?: "asc" | "desc";
}

// ==========================================
// Stock Reconciliation (Fase 3.3D)
// ==========================================

export interface ReconciliationItem {
  warehouseId: string;
  warehouseName: string;
  variantId: string;
  variantName: string;
  sku: string;
  onHand: string;
  ledgerBalance: string;
  difference: string;
  status: ReconciliationStatus;
}

export interface ReconciliationQueryParams {
  warehouseId?: string;
  variantId?: string;
  productId?: string;
  status?: ReconciliationStatus | "";
  page?: number;
  limit?: number;
}

// ==========================================
// Stock Transfers (Fase 3.4)
// ==========================================

export interface StockTransferListItem {
  id: string;
  organizationId: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  referenceNumber: string;
  status: StockTransferStatus;
  note: string | null;
  itemCount: number;
  createdById: string;
  createdAt: string;
  completedAt: string | null;
  sourceWarehouse: InventoryWarehouseSummaryRef;
  destinationWarehouse: InventoryWarehouseSummaryRef;
  createdBy: InventoryUserSummary;
}

export interface StockTransferItemMovement {
  id: string;
  warehouseId: string;
  variantId: string;
  type: StockMovementType;
  quantityDelta: string;
  balanceBefore: string;
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  note: string | null;
  createdById: string;
  createdAt: string;
}

export interface StockTransferItemDetail {
  id: string;
  transferId: string;
  variantId: string;
  quantity: string;
  createdAt: string;
  variant: InventoryVariantSummaryRef & {
    product: InventoryProductSummaryRef;
  };
  movements: StockTransferItemMovement[];
}

export interface StockTransferDetail {
  id: string;
  organizationId: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  referenceNumber: string;
  status: StockTransferStatus;
  note: string | null;
  createdById: string;
  createdAt: string;
  completedAt: string | null;
  sourceWarehouse: InventoryWarehouseSummaryRef;
  destinationWarehouse: InventoryWarehouseSummaryRef;
  createdBy: InventoryUserSummary;
  items: StockTransferItemDetail[];
}

export interface TransferQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: StockTransferStatus | "";
  sourceWarehouseId?: string;
  destinationWarehouseId?: string;
  startDate?: string;
  endDate?: string;
  sort?: "createdAt" | "completedAt" | "referenceNumber" | "status";
  order?: "asc" | "desc";
}

export interface CreateTransferPayload {
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  referenceNumber?: string;
  note?: string;
}

export interface UpdateTransferPayload {
  sourceWarehouseId?: string;
  destinationWarehouseId?: string;
  referenceNumber?: string;
  note?: string | null;
}

export interface CompleteTransferResponse {
  transfer: StockTransferDetail;
  movements: AppliedMovementSummary[];
  balances: UpdatedBalanceSummary[];
  replayed: boolean;
}

// ==========================================
// Label Maps
// ==========================================

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  IN_STOCK: "In Stock",
  LOW_STOCK: "Low Stock",
  OUT_OF_STOCK: "Out of Stock",
};

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  OPENING: "Opening Stock",
  IN: "Stock In",
  OUT: "Stock Out",
  ADJUSTMENT_IN: "Adjustment In",
  ADJUSTMENT_OUT: "Adjustment Out",
  TRANSFER_OUT: "Transfer Out",
  TRANSFER_IN: "Transfer In",
  SALE: "Sale",
  SALE_RETURN: "Sales Return",
};

export const TRANSFER_STATUS_LABELS: Record<StockTransferStatus, string> = {
  DRAFT: "Draft",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const RECONCILIATION_STATUS_LABELS: Record<ReconciliationStatus, string> =
  {
    MATCH: "Match",
    MISMATCH: "Mismatch",
  };
