import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { organizationApi } from "../services/organization-api";

export function useOrganization(enabled = true) {
  return useQuery({
    queryKey: ["currentOrganization"],
    queryFn: organizationApi.getCurrentOrganization,
    enabled,
  });
}

export function useMyOrganizations(enabled = true) {
  return useQuery({
    queryKey: ["myOrganizations"],
    queryFn: organizationApi.getMyOrganizations,
    enabled,
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationApi.createOrganization,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth-me"] }),
        queryClient.invalidateQueries({ queryKey: ["currentOrganization"] }),
        queryClient.invalidateQueries({ queryKey: ["myOrganizations"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });
}

export function useSwitchOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationApi.switchOrganization,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["auth-me"] }),
        queryClient.invalidateQueries({ queryKey: ["currentOrganization"] }),
        queryClient.invalidateQueries({ queryKey: ["myOrganizations"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: organizationApi.updateOrganization,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["currentOrganization"] }),
        queryClient.invalidateQueries({ queryKey: ["myOrganizations"] }),
      ]);
    },
  });
}
