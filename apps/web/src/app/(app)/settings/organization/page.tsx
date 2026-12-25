"use client";

import { useAuth } from "@/features/auth/hooks/useAuth";
import { useOrganization } from "@/features/organization/hooks/useOrganization";
import { OrganizationInformation } from "@/features/organization/components/organization-information";
import { OrganizationMembers } from "@/features/organization/components/organization-members";
import { DangerZone } from "@/features/organization/components/danger-zone";
import { OrganizationSkeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/components/feedback/api-error";

export default function OrganizationSettingsPage() {
  const { data: user } = useAuth();
  const {
    data: response,
    isLoading,
    isError,
    error,
    refetch,
  } = useOrganization();

  if (isLoading) {
    return <OrganizationSkeleton />;
  }

  if (isError || !response) {
    return <ApiError error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Organization Settings
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Manage your organization details, members, and preferences.
        </p>
      </div>

      <div className="space-y-6">
        <OrganizationInformation
          organization={response.organization}
          membership={response.membership}
        />
        <OrganizationMembers
          currentUser={user}
          membership={response.membership}
        />
        <DangerZone role={response.membership.role} />
      </div>
    </div>
  );
}
