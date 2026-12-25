import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { crmApi } from "../services/crm-api";
import type {
  CustomerStatus,
  UpdateCustomerPayload,
} from "../types/customer.types";
import { crmKeys } from "./use-customers";

export function useCustomerDetail(customerId: string) {
  return useQuery({
    queryKey: crmKeys.customerDetail(customerId),
    queryFn: () => crmApi.getCustomer(customerId),
    enabled: Boolean(customerId),
  });
}

export function useUpdateCustomer(customerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateCustomerPayload) =>
      crmApi.updateCustomer(customerId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: crmKeys.customerDetail(customerId),
        }),
        queryClient.invalidateQueries({ queryKey: crmKeys.customers() }),
        queryClient.invalidateQueries({ queryKey: crmKeys.overview() }),
        queryClient.invalidateQueries({ queryKey: crmKeys.tags() }),
      ]);
    },
  });
}

export function useUpdateCustomerStatus(customerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (status: CustomerStatus) =>
      crmApi.updateStatus(customerId, status),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: crmKeys.customerDetail(customerId),
        }),
        queryClient.invalidateQueries({ queryKey: crmKeys.customers() }),
        queryClient.invalidateQueries({ queryKey: crmKeys.overview() }),
      ]);
    },
  });
}

export function useCreateCustomerNote(customerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (content: string) => crmApi.createNote(customerId, content),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: crmKeys.customerDetail(customerId),
      });
    },
  });
}

export function useUpdateCustomerNote(customerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ noteId, content }: { noteId: string; content: string }) =>
      crmApi.updateNote(customerId, noteId, content),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: crmKeys.customerDetail(customerId),
      });
    },
  });
}

export function useDeleteCustomerNote(customerId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (noteId: string) => crmApi.deleteNote(customerId, noteId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: crmKeys.customerDetail(customerId),
      });
    },
  });
}
