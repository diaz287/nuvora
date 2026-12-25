import { api, clearAccessToken, setAccessToken } from "@/lib/api/client";
import { clearAuthState } from "@/features/auth/session";
import type { ApiResponse } from "@/types/api";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  activeOrganizationId: string | null;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponseData {
  accessToken: string;
  expiresIn: number;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export const authApi = {
  register: async (payload: RegisterPayload) => {
    const response = await api.post<
      ApiResponse<{ user: { id: string; name: string; email: string } }>
    >("/auth/register", payload);
    return response.data;
  },

  login: async (payload: LoginPayload) => {
    const response = await api.post<ApiResponse<LoginResponseData>>(
      "/auth/login",
      payload,
    );
    setAccessToken(response.data.accessToken);
    return response.data;
  },

  me: async () => {
    const response = await api.get<ApiResponse<{ user: AuthUser }>>("/auth/me");
    return response.data.user;
  },

  logout: async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      clearAccessToken();
      clearAuthState();
    }
  },
};
