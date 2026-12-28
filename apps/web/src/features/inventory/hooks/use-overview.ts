import { useQuery } from "@tanstack/react-query";
import { inventoryApi } from "../services/inventory-api";
import type {
  RecentMovementsQueryParams,
  StockAlertsQueryParams,
} from "../types/inventory.types";
import { inventoryKeys } from "./inventory-keys";

export function useInventoryOverview() {
  return useQuery({
    queryKey: inventoryKeys.overview(),
    queryFn: inventoryApi.getOverview,
  });
}

export function useStockAlerts(params: StockAlertsQueryParams = {}) {
  return useQuery({
    queryKey: inventoryKeys.alerts(params),
    queryFn: () => inventoryApi.getStockAlerts(params),
    placeholderData: (prev) => prev,
  });
}

export function useRecentMovements(params: RecentMovementsQueryParams = {}) {
  return useQuery({
    queryKey: inventoryKeys.recentMovements(params),
    queryFn: () => inventoryApi.getRecentMovements(params),
    placeholderData: (prev) => prev,
  });
}

export function useWarehouseSummary() {
  return useQuery({
    queryKey: inventoryKeys.warehouseSummary(),
    queryFn: inventoryApi.getWarehouseSummary,
  });
}
