import { useQuery } from "@tanstack/react-query";
import { inventoryApi } from "../services/inventory-api";
import type { WarehouseQueryParams } from "../types/inventory.types";
import { inventoryKeys } from "./inventory-keys";

export function useWarehouses(params: WarehouseQueryParams = {}) {
  return useQuery({
    queryKey: inventoryKeys.warehouseList(params),
    queryFn: () => inventoryApi.listWarehouses(params),
    placeholderData: (prev) => prev,
  });
}
