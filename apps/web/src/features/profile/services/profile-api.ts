import { api } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";

export interface UserSettings {
  id: string;
  theme: string;
  language: string;
  timezone: string;
  notifications: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
}

export interface ProfileResponse {
  user: UserProfile;
  settings: UserSettings;
}

export const profileApi = {
  getProfile: async () => {
    const response = await api.get<ApiResponse<ProfileResponse>>("/profile");
    return response.data;
  },

  updateProfile: async (payload: { name?: string; avatarUrl?: string }) => {
    const response = await api.patch<ApiResponse<UserProfile>>(
      "/profile",
      payload,
    );
    return response.data;
  },

  updateSettings: async (payload: {
    theme?: string;
    language?: string;
    timezone?: string;
    notifications?: boolean;
  }) => {
    const response = await api.patch<ApiResponse<{ settings: UserSettings }>>(
      "/profile/settings",
      payload,
    );
    return response.data.settings;
  },
};
