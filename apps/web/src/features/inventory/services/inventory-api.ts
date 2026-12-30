import { api } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";
import type {
  Category,
  CategoryQueryParams,
  CompleteTransferResponse,
  CreateCategoryPayload,
  CreateProductPayload,
  CreateProductVariantPayload,
  CreateTransferPayload,
  CreateWarehousePayload,
  InventoryOverview,
  MovementQueryParams,
  PaginatedResponse,
  Product,
  ProductQueryParams,
  ProductVariant,
  RecentMovementItem,
  RecentMovementsQueryParams,
  ReconciliationItem,
  ReconciliationQueryParams,
  StockAdjustmentPayload,
  StockAlertItem,
  StockAlertsQueryParams,
  StockBalanceItem,
  StockBalanceQueryParams,
  StockMovementItem,
  StockOperationPayload,
  StockOperationResponse,
  StockTransferDetail,
  StockTransferItemDetail,
  StockTransferListItem,
  TransferQueryParams,
  UpdateCategoryPayload,
  UpdateProductPayload,
  UpdateProductVariantPayload,
  UpdateTransferPayload,
  UpdateWarehousePayload,
  VariantBalanceDetail,
  Warehouse,
  WarehouseQueryParams,
  WarehouseSummaryItem,
  WarehouseSummaryResponse,
} from "../types/inventory.types";

function buildQuery(
  params: Record<string, string | number | boolean | undefined>,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    qs.set(key, String(value));
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

function idempotencyHeaders(idempotencyKey: string): HeadersInit {
  return {
    "Idempotency-Key": idempotencyKey,
  };
}

export const inventoryApi = {
  // ==========================================
  // Overview (Fase 3.5)
  // ==========================================
  getOverview: async (): Promise<InventoryOverview> => {
    const response = await api.get<ApiResponse<InventoryOverview>>(
      "/inventory/overview",
    );
    return response.data;
  },

  getStockAlerts: async (
    params: StockAlertsQueryParams = {},
  ): Promise<PaginatedResponse<StockAlertItem>> => {
    const query = buildQuery({
      status: params.status,
      warehouseId: params.warehouseId,
      search: params.search?.trim(),
      page: params.page,
      limit: params.limit,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<StockAlertItem>>
    >(`/inventory/overview/stock-alerts${query}`);
    return response.data;
  },

  getRecentMovements: async (
    params: RecentMovementsQueryParams = {},
  ): Promise<PaginatedResponse<RecentMovementItem>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<RecentMovementItem>>
    >(`/inventory/overview/recent-movements${query}`);
    return response.data;
  },

  getWarehouseSummary: async (): Promise<WarehouseSummaryResponse> => {
    const response = await api.get<
      ApiResponse<{ items: WarehouseSummaryItem[] }>
    >("/inventory/overview/warehouse-summary");
    const thresholdNote =
      typeof response.meta?.thresholdNote === "string"
        ? response.meta.thresholdNote
        : "Minimum stock threshold applies at the organization level across all active warehouses.";
    return {
      items: response.data.items,
      thresholdNote,
    };
  },

  // ==========================================
  // Categories (Fase 3.2A)
  // ==========================================
  listCategories: async (
    params: CategoryQueryParams = {},
  ): Promise<PaginatedResponse<Category>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
      search: params.search?.trim(),
      includeArchived: params.includeArchived,
      sort: params.sort,
      order: params.order,
    });
    const response = await api.get<ApiResponse<PaginatedResponse<Category>>>(
      `/inventory/categories${query}`,
    );
    return response.data;
  },

  getCategory: async (categoryId: string): Promise<Category> => {
    const response = await api.get<ApiResponse<{ category: Category }>>(
      `/inventory/categories/${categoryId}`,
    );
    return response.data.category;
  },

  createCategory: async (payload: CreateCategoryPayload): Promise<Category> => {
    const response = await api.post<ApiResponse<{ category: Category }>>(
      "/inventory/categories",
      payload,
    );
    return response.data.category;
  },

  updateCategory: async (
    categoryId: string,
    payload: UpdateCategoryPayload,
  ): Promise<Category> => {
    const response = await api.patch<ApiResponse<{ category: Category }>>(
      `/inventory/categories/${categoryId}`,
      payload,
    );
    return response.data.category;
  },

  archiveCategory: async (
    categoryId: string,
  ): Promise<{ archived: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ archived: boolean; id: string }>
    >(`/inventory/categories/${categoryId}`);
    return response.data;
  },

  // ==========================================
  // Warehouses (Fase 3.2A)
  // ==========================================
  listWarehouses: async (
    params: WarehouseQueryParams = {},
  ): Promise<PaginatedResponse<Warehouse>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
      search: params.search?.trim(),
      status: params.status,
      includeArchived: params.includeArchived,
      sort: params.sort,
      order: params.order,
    });
    const response = await api.get<ApiResponse<PaginatedResponse<Warehouse>>>(
      `/inventory/warehouses${query}`,
    );
    return response.data;
  },

  getWarehouse: async (warehouseId: string): Promise<Warehouse> => {
    const response = await api.get<ApiResponse<{ warehouse: Warehouse }>>(
      `/inventory/warehouses/${warehouseId}`,
    );
    return response.data.warehouse;
  },

  createWarehouse: async (
    payload: CreateWarehousePayload,
  ): Promise<Warehouse> => {
    const response = await api.post<ApiResponse<{ warehouse: Warehouse }>>(
      "/inventory/warehouses",
      payload,
    );
    return response.data.warehouse;
  },

  updateWarehouse: async (
    warehouseId: string,
    payload: UpdateWarehousePayload,
  ): Promise<Warehouse> => {
    const response = await api.patch<ApiResponse<{ warehouse: Warehouse }>>(
      `/inventory/warehouses/${warehouseId}`,
      payload,
    );
    return response.data.warehouse;
  },

  deactivateWarehouse: async (
    warehouseId: string,
  ): Promise<{ deactivated: boolean; id: string; status: string }> => {
    const response = await api.delete<
      ApiResponse<{ deactivated: boolean; id: string; status: string }>
    >(`/inventory/warehouses/${warehouseId}`);
    return response.data;
  },

  // ==========================================
  // Products & Variants (Fase 3.2B)
  // ==========================================
  listProducts: async (
    params: ProductQueryParams = {},
  ): Promise<PaginatedResponse<Product>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
      search: params.search?.trim(),
      categoryId: params.categoryId,
      status: params.status,
      includeArchived: params.includeArchived,
      sort: params.sort,
      order: params.order,
    });
    const response = await api.get<ApiResponse<PaginatedResponse<Product>>>(
      `/inventory/products${query}`,
    );
    return response.data;
  },

  getProduct: async (productId: string): Promise<Product> => {
    const response = await api.get<ApiResponse<{ product: Product }>>(
      `/inventory/products/${productId}`,
    );
    return response.data.product;
  },

  createProduct: async (payload: CreateProductPayload): Promise<Product> => {
    const response = await api.post<ApiResponse<{ product: Product }>>(
      "/inventory/products",
      payload,
    );
    return response.data.product;
  },

  updateProduct: async (
    productId: string,
    payload: UpdateProductPayload,
  ): Promise<Product> => {
    const response = await api.patch<ApiResponse<{ product: Product }>>(
      `/inventory/products/${productId}`,
      payload,
    );
    return response.data.product;
  },

  archiveProduct: async (
    productId: string,
  ): Promise<{ archived: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ archived: boolean; id: string }>
    >(`/inventory/products/${productId}`);
    return response.data;
  },

  addVariant: async (
    productId: string,
    payload: CreateProductVariantPayload,
  ): Promise<ProductVariant> => {
    const response = await api.post<ApiResponse<{ variant: ProductVariant }>>(
      `/inventory/products/${productId}/variants`,
      payload,
    );
    return response.data.variant;
  },

  updateVariant: async (
    productId: string,
    variantId: string,
    payload: UpdateProductVariantPayload,
  ): Promise<ProductVariant> => {
    const response = await api.patch<ApiResponse<{ variant: ProductVariant }>>(
      `/inventory/products/${productId}/variants/${variantId}`,
      payload,
    );
    return response.data.variant;
  },

  archiveVariant: async (
    productId: string,
    variantId: string,
  ): Promise<{ archived: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ archived: boolean; id: string }>
    >(`/inventory/products/${productId}/variants/${variantId}`);
    return response.data;
  },

  // ==========================================
  // Stock Balances & Operations (Fase 3.3B)
  // ==========================================
  listStockBalances: async (
    params: StockBalanceQueryParams = {},
  ): Promise<PaginatedResponse<StockBalanceItem>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
      warehouseId: params.warehouseId,
      variantId: params.variantId,
      productId: params.productId,
      search: params.search?.trim(),
      sort: params.sort,
      order: params.order,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<StockBalanceItem>>
    >(`/inventory/stock/balances${query}`);
    return response.data;
  },

  getVariantBalances: async (
    variantId: string,
  ): Promise<VariantBalanceDetail> => {
    const response = await api.get<ApiResponse<VariantBalanceDetail>>(
      `/inventory/stock/balances/${variantId}`,
    );
    return response.data;
  },

  recordOpening: async (
    payload: StockOperationPayload,
    idempotencyKey: string,
  ): Promise<StockOperationResponse> => {
    const response = await api.post<
      ApiResponse<Omit<StockOperationResponse, "replayed">>
    >("/inventory/stock/opening", payload, {
      headers: idempotencyHeaders(idempotencyKey),
    });
    return {
      ...response.data,
      replayed: Boolean(response.meta?.replayed),
    };
  },

  recordStockIn: async (
    payload: StockOperationPayload,
    idempotencyKey: string,
  ): Promise<StockOperationResponse> => {
    const response = await api.post<
      ApiResponse<Omit<StockOperationResponse, "replayed">>
    >("/inventory/stock/in", payload, {
      headers: idempotencyHeaders(idempotencyKey),
    });
    return {
      ...response.data,
      replayed: Boolean(response.meta?.replayed),
    };
  },

  recordStockOut: async (
    payload: StockOperationPayload,
    idempotencyKey: string,
  ): Promise<StockOperationResponse> => {
    const response = await api.post<
      ApiResponse<Omit<StockOperationResponse, "replayed">>
    >("/inventory/stock/out", payload, {
      headers: idempotencyHeaders(idempotencyKey),
    });
    return {
      ...response.data,
      replayed: Boolean(response.meta?.replayed),
    };
  },

  recordAdjustmentIn: async (
    payload: StockAdjustmentPayload,
    idempotencyKey: string,
  ): Promise<StockOperationResponse> => {
    const response = await api.post<
      ApiResponse<Omit<StockOperationResponse, "replayed">>
    >("/inventory/stock/adjustments/in", payload, {
      headers: idempotencyHeaders(idempotencyKey),
    });
    return {
      ...response.data,
      replayed: Boolean(response.meta?.replayed),
    };
  },

  recordAdjustmentOut: async (
    payload: StockAdjustmentPayload,
    idempotencyKey: string,
  ): Promise<StockOperationResponse> => {
    const response = await api.post<
      ApiResponse<Omit<StockOperationResponse, "replayed">>
    >("/inventory/stock/adjustments/out", payload, {
      headers: idempotencyHeaders(idempotencyKey),
    });
    return {
      ...response.data,
      replayed: Boolean(response.meta?.replayed),
    };
  },

  // ==========================================
  // Movement History (Fase 3.3C)
  // ==========================================
  listMovements: async (
    params: MovementQueryParams = {},
  ): Promise<PaginatedResponse<StockMovementItem>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
      warehouseId: params.warehouseId,
      variantId: params.variantId,
      productId: params.productId,
      type: params.type,
      referenceType: params.referenceType,
      referenceId: params.referenceId,
      createdById: params.createdById,
      startDate: params.startDate,
      endDate: params.endDate,
      search: params.search?.trim(),
      sort: params.sort,
      order: params.order,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<StockMovementItem>>
    >(`/inventory/movements${query}`);
    return response.data;
  },

  getMovement: async (movementId: string): Promise<StockMovementItem> => {
    const response = await api.get<
      ApiResponse<{ movement: StockMovementItem }>
    >(`/inventory/movements/${movementId}`);
    return response.data.movement;
  },

  // ==========================================
  // Stock Reconciliation (Fase 3.3D)
  // ==========================================
  getReconciliation: async (
    params: ReconciliationQueryParams = {},
  ): Promise<PaginatedResponse<ReconciliationItem>> => {
    const query = buildQuery({
      warehouseId: params.warehouseId,
      variantId: params.variantId,
      productId: params.productId,
      status: params.status,
      page: params.page,
      limit: params.limit,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<ReconciliationItem>>
    >(`/inventory/reconciliation${query}`);
    return response.data;
  },

  getVariantReconciliation: async (
    variantId: string,
    params: ReconciliationQueryParams = {},
  ): Promise<PaginatedResponse<ReconciliationItem>> => {
    const query = buildQuery({
      warehouseId: params.warehouseId,
      productId: params.productId,
      status: params.status,
      page: params.page,
      limit: params.limit,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<ReconciliationItem>>
    >(`/inventory/reconciliation/${variantId}${query}`);
    return response.data;
  },

  // ==========================================
  // Stock Transfers (Fase 3.4)
  // ==========================================
  listTransfers: async (
    params: TransferQueryParams = {},
  ): Promise<PaginatedResponse<StockTransferListItem>> => {
    const query = buildQuery({
      page: params.page,
      limit: params.limit,
      search: params.search?.trim(),
      status: params.status,
      sourceWarehouseId: params.sourceWarehouseId,
      destinationWarehouseId: params.destinationWarehouseId,
      startDate: params.startDate,
      endDate: params.endDate,
      sort: params.sort,
      order: params.order,
    });
    const response = await api.get<
      ApiResponse<PaginatedResponse<StockTransferListItem>>
    >(`/inventory/transfers${query}`);
    return response.data;
  },

  getTransfer: async (transferId: string): Promise<StockTransferDetail> => {
    const response = await api.get<
      ApiResponse<{ transfer: StockTransferDetail }>
    >(`/inventory/transfers/${transferId}`);
    return response.data.transfer;
  },

  createTransfer: async (
    payload: CreateTransferPayload,
  ): Promise<StockTransferDetail> => {
    const response = await api.post<
      ApiResponse<{ transfer: StockTransferDetail }>
    >("/inventory/transfers", payload);
    return response.data.transfer;
  },

  updateTransfer: async (
    transferId: string,
    payload: UpdateTransferPayload,
  ): Promise<StockTransferDetail> => {
    const response = await api.patch<
      ApiResponse<{ transfer: StockTransferDetail }>
    >(`/inventory/transfers/${transferId}`, payload);
    return response.data.transfer;
  },

  addTransferItem: async (
    transferId: string,
    payload: { variantId: string; quantity: string },
  ): Promise<StockTransferItemDetail> => {
    const response = await api.post<
      ApiResponse<{ item: StockTransferItemDetail }>
    >(`/inventory/transfers/${transferId}/items`, payload);
    return response.data.item;
  },

  updateTransferItem: async (
    transferId: string,
    itemId: string,
    payload: { quantity: string },
  ): Promise<StockTransferItemDetail> => {
    const response = await api.patch<
      ApiResponse<{ item: StockTransferItemDetail }>
    >(`/inventory/transfers/${transferId}/items/${itemId}`, payload);
    return response.data.item;
  },

  removeTransferItem: async (
    transferId: string,
    itemId: string,
  ): Promise<{ deleted: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ deleted: boolean; id: string }>
    >(`/inventory/transfers/${transferId}/items/${itemId}`);
    return response.data;
  },

  completeTransfer: async (
    transferId: string,
    idempotencyKey: string,
  ): Promise<CompleteTransferResponse> => {
    const response = await api.post<
      ApiResponse<Omit<CompleteTransferResponse, "replayed">>
    >(`/inventory/transfers/${transferId}/complete`, undefined, {
      headers: idempotencyHeaders(idempotencyKey),
    });
    return {
      ...response.data,
      replayed: Boolean(response.meta?.replayed),
    };
  },

  cancelTransfer: async (transferId: string): Promise<StockTransferDetail> => {
    const response = await api.post<
      ApiResponse<{ transfer: StockTransferDetail }>
    >(`/inventory/transfers/${transferId}/cancel`);
    return response.data.transfer;
  },
};
