"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Building2 } from "lucide-react";
import { useCreateOrganization } from "@/features/organization/hooks/useOrganization";
import { timezones } from "@/lib/utils/timezones";
import { LoadingButton } from "@/components/ui/loading-button";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";

const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters")
    .max(150, "Organization name must be at most 150 characters"),
  industry: z.string().max(100).optional(),
  companySize: z.string().max(50).optional(),
  country: z.string().trim().min(1, "Country is required").max(100),
  timezone: z.string().min(1, "Timezone is required").max(100),
  currency: z.string().min(1, "Currency is required").max(10),
});

type CreateOrganizationFormValues = z.infer<typeof createOrganizationSchema>;

export default function OrganizationOnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const createOrganization = useCreateOrganization();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateOrganizationFormValues>({
    resolver: zodResolver(createOrganizationSchema),
    defaultValues: {
      name: "",
      industry: "",
      companySize: "",
      country: "Indonesia",
      timezone: "Asia/Jakarta",
      currency: "IDR",
    },
  });

  const onSubmit = (values: CreateOrganizationFormValues) => {
    setFormError(null);
    createOrganization.mutate(
      {
        name: values.name,
        industry: values.industry?.trim() || undefined,
        companySize: values.companySize || undefined,
        country: values.country,
        timezone: values.timezone,
        currency: values.currency,
      },
      {
        onSuccess: (org) => {
          toast({
            variant: "success",
            title: "Organization created",
            description: `${org.name} is ready.`,
          });
          router.push("/dashboard");
        },
        onError: (err) => {
          if (isApiClientError(err)) {
            if (err.errors && err.errors.length > 0) {
              for (const fieldError of err.errors) {
                if (
                  fieldError.field === "name" ||
                  fieldError.field === "industry" ||
                  fieldError.field === "companySize" ||
                  fieldError.field === "country" ||
                  fieldError.field === "timezone" ||
                  fieldError.field === "currency"
                ) {
                  setError(fieldError.field, { message: fieldError.message });
                }
              }
            }
            setFormError(err.message);
            return;
          }
          setFormError("Unable to create organization. Please try again.");
        },
      },
    );
  };

  return (
    <div className="mx-auto w-full max-w-lg rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-900">
          <Building2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">
          Create your organization
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Set up your workspace to start using your Nuvora dashboard.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="org-name"
            className="block text-sm font-medium text-gray-700"
          >
            Organization Name
          </label>
          <input
            id="org-name"
            type="text"
            placeholder="PT Nuvora Digital"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          {errors.name && (
            <p className="text-xs text-red-600">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="org-industry"
              className="block text-sm font-medium text-gray-700"
            >
              Industry
            </label>
            <input
              id="org-industry"
              type="text"
              placeholder="Technology"
              {...register("industry")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="org-size"
              className="block text-sm font-medium text-gray-700"
            >
              Company Size
            </label>
            <select
              id="org-size"
              {...register("companySize")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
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

        <div className="space-y-1.5">
          <label
            htmlFor="org-country"
            className="block text-sm font-medium text-gray-700"
          >
            Country
          </label>
          <input
            id="org-country"
            type="text"
            {...register("country")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          {errors.country && (
            <p className="text-xs text-red-600">{errors.country.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="org-timezone"
              className="block text-sm font-medium text-gray-700"
            >
              Timezone
            </label>
            <select
              id="org-timezone"
              {...register("timezone")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            >
              {timezones.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="org-currency"
              className="block text-sm font-medium text-gray-700"
            >
              Currency
            </label>
            <select
              id="org-currency"
              {...register("currency")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            >
              <option value="IDR">IDR - Indonesian Rupiah</option>
              <option value="USD">USD - US Dollar</option>
              <option value="SGD">SGD - Singapore Dollar</option>
            </select>
          </div>
        </div>

        <LoadingButton
          type="submit"
          isPending={createOrganization.isPending}
          loadingText="Creating workspace..."
          className="mt-2 w-full py-2.5"
        >
          Create Organization
        </LoadingButton>
      </form>
    </div>
  );
}
