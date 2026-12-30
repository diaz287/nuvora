import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { inventoryApi } from "../services/inventory-api";
import type {
  CreateWarehousePayload,
  UpdateWarehousePayload,
  WarehouseQueryParams,
} from "../types/inventory.types";
import { inventoryKeys } from "./inventory-keys";

async function invalidateWarehouseDependents(
  queryClient: QueryClient,
  warehouseId?: string,
) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.warehouses(),
    }),
    ...(warehouseId
      ? [
          queryClient.invalidateQueries({
            queryKey: inventoryKeys.warehouseDetail(warehouseId),
          }),
        ]
      : []),
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.overview(),
    }),
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.warehouseSummary(),
    }),
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.alertsAll(),
    }),
  ]);
}

export function useWarehouses(params: WarehouseQueryParams = {}) {
  return useQuery({
    queryKey: inventoryKeys.warehouseList(params),
    queryFn: () => inventoryApi.listWarehouses(params),
    placeholderData: (prev) => prev,
  });
}

export function useWarehouse(warehouseId: string | null) {
  return useQuery({
    queryKey: inventoryKeys.warehouseDetail(warehouseId ?? ""),
    queryFn: () => inventoryApi.getWarehouse(warehouseId ?? ""),
    enabled: Boolean(warehouseId),
  });
}

export function useCreateWarehouse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateWarehousePayload) =>
      inventoryApi.createWarehouse(payload),
    onSuccess: async () => {
      await invalidateWarehouseDependents(queryClient);
    },
  });
}

export function useUpdateWarehouse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      warehouseId,
      payload,
    }: {
      warehouseId: string;
      payload: UpdateWarehousePayload;
    }) => inventoryApi.updateWarehouse(warehouseId, payload),
    onSuccess: async (_data, variables) => {
      await invalidateWarehouseDependents(queryClient, variables.warehouseId);
    },
  });
}

export function useDeactivateWarehouse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (warehouseId: string) =>
      inventoryApi.deactivateWarehouse(warehouseId),
    onSuccess: async (_data, warehouseId) => {
      await invalidateWarehouseDependents(queryClient, warehouseId);
    },
  });
}

export function useActivateWarehouse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (warehouseId: string) =>
      inventoryApi.updateWarehouse(warehouseId, { status: "ACTIVE" }),
    onSuccess: async (_data, warehouseId) => {
      await invalidateWarehouseDependents(queryClient, warehouseId);
    },
  });
}
