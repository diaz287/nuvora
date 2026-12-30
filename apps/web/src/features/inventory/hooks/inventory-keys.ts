import type {
  CategoryQueryParams,
  MovementQueryParams,
  ProductQueryParams,
  RecentMovementsQueryParams,
  ReconciliationQueryParams,
  StockAlertsQueryParams,
  StockBalanceQueryParams,
  TransferQueryParams,
  WarehouseQueryParams,
} from "../types/inventory.types";

export const inventoryKeys = {
  all: ["inventory"] as const,

  overview: () => [...inventoryKeys.all, "overview"] as const,
  alerts: (params: StockAlertsQueryParams = {}) =>
    [...inventoryKeys.all, "alerts", params] as const,
  alertsAll: () => [...inventoryKeys.all, "alerts"] as const,
  warehouseSummary: () => [...inventoryKeys.all, "warehouse-summary"] as const,
  recentMovements: (params: RecentMovementsQueryParams = {}) =>
    [...inventoryKeys.all, "recent-movements", params] as const,
  recentMovementsAll: () =>
    [...inventoryKeys.all, "recent-movements"] as const,

  categories: () => [...inventoryKeys.all, "categories"] as const,
  categoryList: (params: CategoryQueryParams = {}) =>
    [...inventoryKeys.categories(), "list", params] as const,
  categoryDetail: (categoryId: string) =>
    [...inventoryKeys.categories(), "detail", categoryId] as const,

  warehouses: () => [...inventoryKeys.all, "warehouses"] as const,
  warehouseList: (params: WarehouseQueryParams = {}) =>
    [...inventoryKeys.warehouses(), "list", params] as const,
  warehouseDetail: (warehouseId: string) =>
    [...inventoryKeys.warehouses(), "detail", warehouseId] as const,

  products: () => [...inventoryKeys.all, "products"] as const,
  productList: (params: ProductQueryParams = {}) =>
    [...inventoryKeys.products(), "list", params] as const,
  productDetail: (productId: string) =>
    [...inventoryKeys.products(), "detail", productId] as const,

  stock: () => [...inventoryKeys.all, "stock"] as const,
  stockBalanceList: (params: StockBalanceQueryParams = {}) =>
    [...inventoryKeys.stock(), "list", params] as const,
  variantBalance: (variantId: string) =>
    [...inventoryKeys.stock(), "variant", variantId] as const,

  transfers: () => [...inventoryKeys.all, "transfers"] as const,
  transferList: (params: TransferQueryParams = {}) =>
    [...inventoryKeys.transfers(), "list", params] as const,
  transferDetail: (transferId: string) =>
    [...inventoryKeys.transfers(), "detail", transferId] as const,

  movements: () => [...inventoryKeys.all, "movements"] as const,
  movementList: (params: MovementQueryParams = {}) =>
    [...inventoryKeys.movements(), "list", params] as const,
  movementDetail: (movementId: string) =>
    [...inventoryKeys.movements(), "detail", movementId] as const,

  reconciliation: () => [...inventoryKeys.all, "reconciliation"] as const,
  reconciliationList: (params: ReconciliationQueryParams = {}) =>
    [...inventoryKeys.reconciliation(), "list", params] as const,
  variantReconciliation: (
    variantId: string,
    params: ReconciliationQueryParams = {},
  ) => [...inventoryKeys.reconciliation(), "variant", variantId, params] as const,
};
