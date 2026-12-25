import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { crmApi } from "../services/crm-api";
import type {
  CreateCustomerPayload,
  CustomerQueryParams,
} from "../types/customer.types";

export const crmKeys = {
  all: ["crm"] as const,
  overview: () => [...crmKeys.all, "overview"] as const,
  customers: () => [...crmKeys.all, "customers"] as const,
  customerList: (params: CustomerQueryParams) =>
    [...crmKeys.customers(), "list", params] as const,
  customerDetail: (customerId: string) =>
    [...crmKeys.customers(), "detail", customerId] as const,
  customerActivities: (customerId: string, page: number) =>
    [...crmKeys.customers(), "activities", customerId, page] as const,
  tags: () => [...crmKeys.all, "tags"] as const,
};

export function useCrmOverview() {
  return useQuery({
    queryKey: crmKeys.overview(),
    queryFn: crmApi.getOverview,
  });
}

export function useCustomers(params: CustomerQueryParams) {
  return useQuery({
    queryKey: crmKeys.customerList(params),
    queryFn: () => crmApi.listCustomers(params),
    placeholderData: (prev) => prev,
  });
}

export function useTags() {
  return useQuery({
    queryKey: crmKeys.tags(),
    queryFn: crmApi.listTags,
  });
}

export function useCreateTag() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: crmApi.createTag,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: crmKeys.tags() });
    },
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCustomerPayload) =>
      crmApi.createCustomer(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: crmKeys.customers() }),
        queryClient.invalidateQueries({ queryKey: crmKeys.overview() }),
        queryClient.invalidateQueries({ queryKey: crmKeys.tags() }),
      ]);
    },
  });
}

export function useArchiveCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (customerId: string) => crmApi.archiveCustomer(customerId),
    onSuccess: async (_data, customerId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: crmKeys.customers() }),
        queryClient.invalidateQueries({ queryKey: crmKeys.overview() }),
        queryClient.invalidateQueries({
          queryKey: crmKeys.customerDetail(customerId),
        }),
        queryClient.invalidateQueries({ queryKey: crmKeys.tags() }),
      ]);
    },
  });
}
