import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryApi } from "../services/inventory-api";
import type {
  CategoryQueryParams,
  CreateCategoryPayload,
  UpdateCategoryPayload,
} from "../types/inventory.types";
import { inventoryKeys } from "./inventory-keys";

export function useCategories(params: CategoryQueryParams = {}) {
  return useQuery({
    queryKey: inventoryKeys.categoryList(params),
    queryFn: () => inventoryApi.listCategories(params),
    placeholderData: (prev) => prev,
  });
}

export function useCategory(categoryId: string | null) {
  return useQuery({
    queryKey: inventoryKeys.categoryDetail(categoryId ?? ""),
    queryFn: () => inventoryApi.getCategory(categoryId ?? ""),
    enabled: Boolean(categoryId),
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCategoryPayload) =>
      inventoryApi.createCategory(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: inventoryKeys.categories(),
      });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      payload,
    }: {
      categoryId: string;
      payload: UpdateCategoryPayload;
    }) => inventoryApi.updateCategory(categoryId, payload),
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.categories(),
        }),
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.categoryDetail(variables.categoryId),
        }),
      ]);
    },
  });
}

export function useArchiveCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryId: string) =>
      inventoryApi.archiveCategory(categoryId),
    onSuccess: async (_data, categoryId) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.categories(),
        }),
        queryClient.invalidateQueries({
          queryKey: inventoryKeys.categoryDetail(categoryId),
        }),
      ]);
    },
  });
}
