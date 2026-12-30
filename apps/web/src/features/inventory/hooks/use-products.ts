import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { inventoryApi } from "../services/inventory-api";
import type {
  CreateProductPayload,
  CreateProductVariantPayload,
  ProductQueryParams,
  UpdateProductPayload,
  UpdateProductVariantPayload,
} from "../types/inventory.types";
import { inventoryKeys } from "./inventory-keys";

async function invalidateProductDependents(
  queryClient: QueryClient,
  productId?: string,
) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.products(),
    }),
    ...(productId
      ? [
          queryClient.invalidateQueries({
            queryKey: inventoryKeys.productDetail(productId),
          }),
        ]
      : []),
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.overview(),
    }),
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.alertsAll(),
    }),
    queryClient.invalidateQueries({
      queryKey: inventoryKeys.warehouseSummary(),
    }),
  ]);
}

export function useProducts(params: ProductQueryParams = {}) {
  return useQuery({
    queryKey: inventoryKeys.productList(params),
    queryFn: () => inventoryApi.listProducts(params),
    placeholderData: (prev) => prev,
  });
}

export function useProduct(productId: string | null) {
  return useQuery({
    queryKey: inventoryKeys.productDetail(productId ?? ""),
    queryFn: () => inventoryApi.getProduct(productId ?? ""),
    enabled: Boolean(productId),
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateProductPayload) =>
      inventoryApi.createProduct(payload),
    onSuccess: async (created) => {
      await invalidateProductDependents(queryClient, created.id);
    },
  });
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: UpdateProductPayload;
    }) => inventoryApi.updateProduct(productId, payload),
    onSuccess: async (_data, variables) => {
      await invalidateProductDependents(queryClient, variables.productId);
    },
  });
}

export function useArchiveProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (productId: string) => inventoryApi.archiveProduct(productId),
    onSuccess: async (_data, productId) => {
      await invalidateProductDependents(queryClient, productId);
    },
  });
}

export function useAddVariant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: CreateProductVariantPayload;
    }) => inventoryApi.addVariant(productId, payload),
    onSuccess: async (_data, variables) => {
      await invalidateProductDependents(queryClient, variables.productId);
    },
  });
}

export function useUpdateVariant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      variantId,
      payload,
    }: {
      productId: string;
      variantId: string;
      payload: UpdateProductVariantPayload;
    }) => inventoryApi.updateVariant(productId, variantId, payload),
    onSuccess: async (_data, variables) => {
      await invalidateProductDependents(queryClient, variables.productId);
    },
  });
}

export function useArchiveVariant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      variantId,
    }: {
      productId: string;
      variantId: string;
    }) => inventoryApi.archiveVariant(productId, variantId),
    onSuccess: async (_data, variables) => {
      await invalidateProductDependents(queryClient, variables.productId);
    },
  });
}
