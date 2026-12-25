import { api } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";
import type {
  CreateCustomerPayload,
  CrmOverview,
  Customer,
  CustomerActivity,
  CustomerDetail,
  CustomerListResponse,
  CustomerMutationResult,
  CustomerNote,
  CustomerQueryParams,
  CustomerStatus,
  DuplicateMeta,
  PaginationMeta,
  Tag,
  UpdateCustomerPayload,
} from "../types/customer.types";

function buildQueryString(params: CustomerQueryParams): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.status) qs.set("status", params.status);
  if (params.type) qs.set("type", params.type);
  if (params.source) qs.set("source", params.source);
  if (params.tag) qs.set("tag", params.tag);
  if (params.sort) qs.set("sort", params.sort);
  if (params.order) qs.set("order", params.order);

  const str = qs.toString();
  return str ? `?${str}` : "";
}

function extractDuplicateMeta(meta?: Record<string, unknown>): DuplicateMeta {
  const duplicateWarning = Boolean(meta?.duplicateWarning);
  const possibleDuplicates = Array.isArray(meta?.possibleDuplicates)
    ? (meta.possibleDuplicates as DuplicateMeta["possibleDuplicates"])
    : [];

  return { duplicateWarning, possibleDuplicates };
}

export const crmApi = {
  getOverview: async (): Promise<CrmOverview> => {
    const response = await api.get<ApiResponse<CrmOverview>>("/crm/overview");
    return response.data;
  },

  listCustomers: async (
    params: CustomerQueryParams = {},
  ): Promise<CustomerListResponse> => {
    const response = await api.get<ApiResponse<CustomerListResponse>>(
      `/customers${buildQueryString(params)}`,
    );
    return response.data;
  },

  getCustomer: async (customerId: string): Promise<CustomerDetail> => {
    const response = await api.get<ApiResponse<{ customer: CustomerDetail }>>(
      `/customers/${customerId}`,
    );
    return response.data.customer;
  },

  createCustomer: async (
    payload: CreateCustomerPayload,
  ): Promise<CustomerMutationResult> => {
    const response = await api.post<ApiResponse<{ customer: Customer }>>(
      "/customers",
      payload,
    );
    return {
      customer: response.data.customer,
      duplicateMeta: extractDuplicateMeta(response.meta),
    };
  },

  updateCustomer: async (
    customerId: string,
    payload: UpdateCustomerPayload,
  ): Promise<CustomerMutationResult> => {
    const response = await api.patch<ApiResponse<{ customer: Customer }>>(
      `/customers/${customerId}`,
      payload,
    );
    return {
      customer: response.data.customer,
      duplicateMeta: extractDuplicateMeta(response.meta),
    };
  },

  updateStatus: async (
    customerId: string,
    status: CustomerStatus,
  ): Promise<Customer> => {
    const response = await api.patch<ApiResponse<{ customer: Customer }>>(
      `/customers/${customerId}/status`,
      { status },
    );
    return response.data.customer;
  },

  archiveCustomer: async (
    customerId: string,
  ): Promise<{ archived: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ archived: boolean; id: string }>
    >(`/customers/${customerId}`);
    return response.data;
  },

  listNotes: async (customerId: string): Promise<CustomerNote[]> => {
    const response = await api.get<ApiResponse<{ items: CustomerNote[] }>>(
      `/customers/${customerId}/notes`,
    );
    return response.data.items;
  },

  createNote: async (
    customerId: string,
    content: string,
  ): Promise<CustomerNote> => {
    const response = await api.post<ApiResponse<{ note: CustomerNote }>>(
      `/customers/${customerId}/notes`,
      { content },
    );
    return response.data.note;
  },

  updateNote: async (
    customerId: string,
    noteId: string,
    content: string,
  ): Promise<CustomerNote> => {
    const response = await api.patch<ApiResponse<{ note: CustomerNote }>>(
      `/customers/${customerId}/notes/${noteId}`,
      { content },
    );
    return response.data.note;
  },

  deleteNote: async (
    customerId: string,
    noteId: string,
  ): Promise<{ archived: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ archived: boolean; id: string }>
    >(`/customers/${customerId}/notes/${noteId}`);
    return response.data;
  },

  listActivities: async (
    customerId: string,
    page = 1,
    limit = 30,
  ): Promise<{ items: CustomerActivity[]; pagination: PaginationMeta }> => {
    const response = await api.get<
      ApiResponse<{ items: CustomerActivity[]; pagination: PaginationMeta }>
    >(`/customers/${customerId}/activities?page=${page}&limit=${limit}`);
    return response.data;
  },

  listTags: async (): Promise<Tag[]> => {
    const response = await api.get<ApiResponse<{ items: Tag[] }>>("/tags");
    return response.data.items;
  },

  createTag: async (payload: { name: string; color?: string }): Promise<Tag> => {
    const response = await api.post<ApiResponse<{ tag: Tag }>>(
      "/tags",
      payload,
    );
    return response.data.tag;
  },

  deleteTag: async (tagId: string): Promise<{ deleted: boolean; id: string }> => {
    const response = await api.delete<
      ApiResponse<{ deleted: boolean; id: string }>
    >(`/tags/${tagId}`);
    return response.data;
  },
};
