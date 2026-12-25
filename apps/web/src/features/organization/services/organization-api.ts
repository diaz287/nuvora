import { api } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  companySize: string | null;
  country: string;
  timezone: string;
  currency: string;
  logoUrl: string | null;
}

export interface OrganizationMembership {
  role: string;
  joinedAt: string;
}

export interface OrganizationResponse {
  organization: Organization;
  membership: OrganizationMembership;
}

export interface OrganizationListItem {
  id: string;
  name: string;
  slug: string;
  role: string;
  isActive: boolean;
}

export interface CreateOrganizationPayload {
  name: string;
  industry?: string;
  companySize?: string;
  country?: string;
  timezone?: string;
  currency?: string;
}

export const organizationApi = {
  createOrganization: async (payload: CreateOrganizationPayload) => {
    const response = await api.post<
      ApiResponse<{ organization: Organization }>
    >("/organizations", payload);
    return response.data.organization;
  },

  getMyOrganizations: async () => {
    const response =
      await api.get<ApiResponse<{ items: OrganizationListItem[] }>>(
        "/organizations",
      );
    return response.data.items;
  },

  switchOrganization: async (organizationId: string) => {
    const response = await api.post<
      ApiResponse<{ id: string; name: string; slug: string; role: string }>
    >("/organizations/switch", { organizationId });
    return response.data;
  },

  getCurrentOrganization: async () => {
    const response = await api.get<ApiResponse<OrganizationResponse>>(
      "/organizations/current",
    );
    return response.data;
  },

  updateOrganization: async (payload: {
    name?: string;
    industry?: string;
    companySize?: string;
    country?: string;
    timezone?: string;
    currency?: string;
  }) => {
    const response = await api.patch<
      ApiResponse<{ organization: Organization }>
    >("/organizations/current", payload);
    return response.data.organization;
  },
};
