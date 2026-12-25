"use client";

import { useProfile } from "@/features/profile/hooks/useProfile";
import { PersonalInformation } from "@/features/profile/components/personal-information";
import { PreferencesForm } from "@/features/profile/components/preferences-form";
import { ProfileSkeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/components/feedback/api-error";

export default function ProfilePage() {
  const { data: profile, isLoading, isError, error, refetch } = useProfile();

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (isError || !profile) {
    return <ApiError error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
        <p className="text-gray-500 text-sm mt-1">
          Manage your personal information and preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-6">
          <PersonalInformation user={profile.user} />
        </div>
        <div className="space-y-6">
          {profile.settings && <PreferencesForm settings={profile.settings} />}
        </div>
      </div>
    </div>
  );
}
