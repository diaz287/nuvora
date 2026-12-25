"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect } from "react";
import { useUpdateOrganization } from "../hooks/useOrganization";
import type {
  Organization,
  OrganizationMembership,
} from "../services/organization-api";
import { timezones } from "@/lib/utils/timezones";
import { useToast } from "@/components/ui/toast";
import { LoadingButton } from "@/components/ui/loading-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { isApiClientError } from "@/lib/api/errors";

const organizationSchema = z.object({
  name: z
    .string()
    .min(2, "Organization name must be at least 2 characters")
    .max(150),
  industry: z.string().max(100).optional().nullable(),
  companySize: z.string().max(50).optional().nullable(),
  country: z.string().min(1, "Country is required").max(100),
  timezone: z.string().max(100),
  currency: z.string().max(10),
});

type OrganizationFormValues = z.infer<typeof organizationSchema>;

export function OrganizationInformation({
  organization,
  membership,
}: {
  organization: Organization;
  membership: OrganizationMembership;
}) {
  const updateOrganization = useUpdateOrganization();
  const { toast } = useToast();
  const canEdit = membership.role === "OWNER" || membership.role === "ADMIN";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization.name,
      industry: organization.industry,
      companySize: organization.companySize,
      country: organization.country,
      timezone: organization.timezone,
      currency: organization.currency,
    },
  });

  const unsaved = useUnsavedChanges(canEdit && isDirty);

  useEffect(() => {
    reset({
      name: organization.name,
      industry: organization.industry,
      companySize: organization.companySize,
      country: organization.country,
      timezone: organization.timezone,
      currency: organization.currency,
    });
  }, [organization, reset]);

  const onSubmit = (data: OrganizationFormValues) => {
    const payload = {
      name: data.name,
      country: data.country,
      timezone: data.timezone,
      currency: data.currency,
      industry: data.industry ?? undefined,
      companySize: data.companySize ?? undefined,
    };

    updateOrganization.mutate(payload, {
      onSuccess: () => {
        toast({
          variant: "success",
          title: "Organization updated successfully",
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to update organization",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-medium mb-1">Organization Information</h2>
          <p className="text-sm text-gray-500">
            Manage your organization&apos;s general information.
          </p>
        </div>
        {canEdit && isDirty && (
          <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 border border-amber-200">
            Unsaved changes
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Organization Name
          </label>
          <input
            type="text"
            {...register("name")}
            disabled={!canEdit}
            className="w-full border border-gray-300 rounded-md p-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Industry
            </label>
            <input
              type="text"
              {...register("industry")}
              disabled={!canEdit}
              className="w-full border border-gray-300 rounded-md p-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Company Size
            </label>
            <select
              {...register("companySize")}
              disabled={!canEdit}
              className="w-full border border-gray-300 rounded-md p-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
            >
              <option value="">Select size</option>
              <option value="1-10">1-10 employees</option>
              <option value="11-50">11-50 employees</option>
              <option value="51-200">51-200 employees</option>
              <option value="201-500">201-500 employees</option>
              <option value="500+">500+ employees</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Country
          </label>
          <input
            type="text"
            {...register("country")}
            disabled={!canEdit}
            className="w-full border border-gray-300 rounded-md p-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
          />
          {errors.country && (
            <p className="mt-1 text-xs text-red-500">
              {errors.country.message}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Timezone
          </label>
          <select
            {...register("timezone")}
            disabled={!canEdit}
            className="w-full border border-gray-300 rounded-md p-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
          >
            {timezones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Currency
          </label>
          <select
            {...register("currency")}
            disabled={!canEdit}
            className="w-full border border-gray-300 rounded-md p-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
          >
            <option value="IDR">IDR - Indonesian Rupiah</option>
            <option value="USD">USD - US Dollar</option>
            <option value="SGD">SGD - Singapore Dollar</option>
          </select>
        </div>

        {canEdit && (
          <div className="flex justify-end gap-2.5 pt-4">
            {isDirty && (
              <LoadingButton
                type="button"
                variant="secondary"
                disabled={updateOrganization.isPending}
                onClick={() =>
                  unsaved.confirmNavigation(() => {
                    reset();
                  })
                }
              >
                Discard
              </LoadingButton>
            )}
            <LoadingButton
              type="submit"
              disabled={!isDirty || isSubmitting}
              isPending={updateOrganization.isPending}
              loadingText="Saving..."
            >
              Save Changes
            </LoadingButton>
          </div>
        )}
      </form>

      <ConfirmDialog
        open={unsaved.isPromptOpen}
        title="Unsaved changes"
        description="You have changes that haven't been saved. Are you sure you want to leave?"
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        destructive
        onConfirm={unsaved.discardAndProceed}
        onCancel={unsaved.cancelNavigation}
      />
    </div>
  );
}
