import { useQuery } from "@tanstack/react-query";
import { api, isApiClientError } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  activeOrganizationId: string | null;
}

export function useAuth() {
  const router = useRouter();

  const query = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ user: User }>>("/auth/me");
      return response.data.user;
    },
    retry: (failureCount, error) => {
      if (isApiClientError(error) && error.status === 401) return false;
      return failureCount < 1;
    },
  });

  useEffect(() => {
    if (
      query.isError &&
      isApiClientError(query.error) &&
      query.error.status === 401
    ) {
      router.push("/login");
    }
  }, [query.isError, query.error, router]);

  return query;
}
