"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect } from "react";
import { useUpdateSettings } from "../hooks/useProfile";
import type { UserSettings } from "../services/profile-api";
import { timezones } from "@/lib/utils/timezones";
import { useToast } from "@/components/ui/toast";
import { LoadingButton } from "@/components/ui/loading-button";
import { isApiClientError } from "@/lib/api/errors";

const settingsSchema = z.object({
  theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
  language: z.string().min(2).max(10),
  timezone: z.string().max(50),
  notifications: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

function normalizeTheme(theme?: string): SettingsFormValues["theme"] {
  if (theme === "LIGHT" || theme === "DARK" || theme === "SYSTEM") {
    return theme;
  }
  return "SYSTEM";
}

export function PreferencesForm({ settings }: { settings: UserSettings }) {
  const updateSettings = useUpdateSettings();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      theme: normalizeTheme(settings.theme),
      language: settings.language || "id",
      timezone: settings.timezone || "Asia/Jakarta",
      notifications: settings.notifications ?? true,
    },
  });

  useEffect(() => {
    reset({
      theme: normalizeTheme(settings.theme),
      language: settings.language || "id",
      timezone: settings.timezone || "Asia/Jakarta",
      notifications: settings.notifications ?? true,
    });
  }, [settings, reset]);

  const onSubmit = (data: SettingsFormValues) => {
    updateSettings.mutate(data, {
      onSuccess: () => {
        toast({
          variant: "success",
          title: "Preferences updated successfully",
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to update preferences",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
      <h2 className="text-lg font-medium mb-4">Preferences</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Theme
          </label>
          <select
            {...register("theme")}
            className="w-full border border-gray-300 rounded-md p-2 text-sm"
          >
            <option value="SYSTEM">System</option>
            <option value="LIGHT">Light</option>
            <option value="DARK">Dark</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Language
          </label>
          <select
            {...register("language")}
            className="w-full border border-gray-300 rounded-md p-2 text-sm"
          >
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Timezone
          </label>
          <select
            {...register("timezone")}
            className="w-full border border-gray-300 rounded-md p-2 text-sm"
          >
            {timezones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            id="notifications"
            {...register("notifications")}
            className="h-4 w-4 rounded border-gray-300 text-black focus:ring-black"
          />
          <label
            htmlFor="notifications"
            className="ml-2 block text-sm text-gray-900"
          >
            Enable email notifications
          </label>
        </div>

        <div className="flex justify-end pt-4">
          <LoadingButton
            type="submit"
            disabled={!isDirty || isSubmitting}
            isPending={updateSettings.isPending}
            loadingText="Saving..."
          >
            Save Preferences
          </LoadingButton>
        </div>
      </form>
    </div>
  );
}
