"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Plus, Tag as TagIcon } from "lucide-react";
import { LoadingButton } from "@/components/ui/loading-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { isApiClientError } from "@/lib/api/errors";
import { useCreateTag, useTags } from "../hooks/use-customers";
import {
  customerFormSchema,
  type CustomerFormValues,
} from "../schemas/customer-schema";
import {
  CUSTOMER_SOURCE_LABELS,
  CUSTOMER_STATUS_LABELS,
  CUSTOMER_TYPE_LABELS,
  type CustomerDetail,
  type CustomerMutationResult,
  type CustomerSource,
  type CustomerStatus,
  type CustomerType,
} from "../types/customer.types";

interface CustomerFormProps {
  mode: "create" | "edit";
  initialData?: CustomerDetail;
  isSubmitting: boolean;
  onSubmitPayload: (
    values: CustomerFormValues,
  ) => Promise<CustomerMutationResult>;
  cancelHref: string;
}

export function CustomerForm({
  mode,
  initialData,
  isSubmitting,
  onSubmitPayload,
  cancelHref,
}: CustomerFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { data: tags = [] } = useTags();
  const createTag = useCreateTag();
  const [formError, setFormError] = useState<string | null>(null);
  const [newTagName, setNewTagName] = useState("");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    initialData?.customerTags.map((rel) => rel.tagId) ?? [],
  );

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isDirty },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: {
      customerType: initialData?.customerType ?? "INDIVIDUAL",
      name: initialData?.name ?? "",
      companyName: initialData?.companyName ?? "",
      email: initialData?.email ?? "",
      phone: initialData?.phone ?? "",
      address: initialData?.address ?? "",
      city: initialData?.city ?? "",
      country: initialData?.country ?? "Indonesia",
      source: initialData?.source ?? "",
      sourceDetail: initialData?.sourceDetail ?? "",
      status: initialData?.status ?? "LEAD",
      tagIds: initialData?.customerTags.map((rel) => rel.tagId) ?? [],
    },
  });

  const customerType = useWatch({ control, name: "customerType" });
  const initialTagIds = initialData?.customerTags.map((rel) => rel.tagId) ?? [];
  const tagsChanged =
    selectedTagIds.length !== initialTagIds.length ||
    selectedTagIds.some((id) => !initialTagIds.includes(id));

  const unsaved = useUnsavedChanges(isDirty || tagsChanged);

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  };

  const handleQuickCreateTag = () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;

    createTag.mutate(
      { name: trimmed },
      {
        onSuccess: (tag) => {
          setSelectedTagIds((prev) =>
            prev.includes(tag.id) ? prev : [...prev, tag.id],
          );
          setNewTagName("");
          toast({
            variant: "success",
            title: `Tag "${tag.name}" created`,
          });
        },
        onError: (err) => {
          toast({
            variant: "error",
            title: "Failed to create tag",
            description: isApiClientError(err) ? err.message : undefined,
          });
        },
      },
    );
  };

  const onSubmit = async (values: CustomerFormValues) => {
    setFormError(null);
    try {
      const result = await onSubmitPayload({
        ...values,
        tagIds: selectedTagIds,
      });

      if (result.duplicateMeta.duplicateWarning) {
        const names = result.duplicateMeta.possibleDuplicates
          .map((d) => `${d.name} (${d.matchedFields.join(", ")})`)
          .join(", ");
        toast({
          variant: "warning",
          title:
            mode === "create"
              ? "Customer saved with duplicate warning"
              : "Customer updated with duplicate warning",
          description: `Possible match found: ${names}`,
        });
      } else {
        toast({
          variant: "success",
          title:
            mode === "create"
              ? "Customer added successfully"
              : "Customer updated successfully",
        });
      }

      router.push(`/crm/customers/${result.customer.id}`);
    } catch (err: unknown) {
      if (isApiClientError(err)) {
        if (err.errors && err.errors.length > 0) {
          for (const fieldError of err.errors) {
            if (
              fieldError.field === "name" ||
              fieldError.field === "email" ||
              fieldError.field === "phone" ||
              fieldError.field === "companyName" ||
              fieldError.field === "country" ||
              fieldError.field === "city" ||
              fieldError.field === "address"
            ) {
              setError(fieldError.field, { message: fieldError.message });
            }
          }
        }
        setFormError(err.message);
        return;
      }

      setFormError("Unable to save customer right now. Please try again.");
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
      noValidate
    >
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{formError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="customer-type"
            className="block text-sm font-medium text-gray-700"
          >
            Customer Type
          </label>
          <select
            id="customer-type"
            {...register("customerType")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          >
            {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map(
              (type) => (
                <option key={type} value={type}>
                  {CUSTOMER_TYPE_LABELS[type]}
                </option>
              ),
            )}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="customer-status"
            className="block text-sm font-medium text-gray-700"
          >
            Status
          </label>
          <select
            id="customer-status"
            {...register("status")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          >
            {(Object.keys(CUSTOMER_STATUS_LABELS) as CustomerStatus[]).map(
              (status) => (
                <option key={status} value={status}>
                  {CUSTOMER_STATUS_LABELS[status]}
                </option>
              ),
            )}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="customer-name"
            className="block text-sm font-medium text-gray-700"
          >
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            id="customer-name"
            type="text"
            placeholder="Andi Pratama"
            aria-invalid={Boolean(errors.name)}
            {...register("name")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          {errors.name && (
            <p className="text-xs text-red-600">{errors.name.message}</p>
          )}
        </div>

        {customerType === "BUSINESS" && (
          <div className="space-y-1.5">
            <label
              htmlFor="customer-company"
              className="block text-sm font-medium text-gray-700"
            >
              Company Name
            </label>
            <input
              id="customer-company"
              type="text"
              placeholder="PT Maju Jaya"
              {...register("companyName")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
            {errors.companyName && (
              <p className="text-xs text-red-600">
                {errors.companyName.message}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="customer-email"
            className="block text-sm font-medium text-gray-700"
          >
            Email
          </label>
          <input
            id="customer-email"
            type="email"
            placeholder="andi@example.com"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          {errors.email && (
            <p className="text-xs text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="customer-phone"
            className="block text-sm font-medium text-gray-700"
          >
            Phone
          </label>
          <input
            id="customer-phone"
            type="tel"
            placeholder="+628123456789"
            {...register("phone")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          {errors.phone && (
            <p className="text-xs text-red-600">{errors.phone.message}</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="customer-address"
          className="block text-sm font-medium text-gray-700"
        >
          Address
        </label>
        <textarea
          id="customer-address"
          rows={2}
          placeholder="Street address"
          {...register("address")}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="customer-city"
            className="block text-sm font-medium text-gray-700"
          >
            City
          </label>
          <input
            id="customer-city"
            type="text"
            placeholder="Semarang"
            {...register("city")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="customer-country"
            className="block text-sm font-medium text-gray-700"
          >
            Country
          </label>
          <input
            id="customer-country"
            type="text"
            aria-invalid={Boolean(errors.country)}
            {...register("country")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          {errors.country && (
            <p className="text-xs text-red-600">{errors.country.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="customer-source"
            className="block text-sm font-medium text-gray-700"
          >
            Customer Source
          </label>
          <select
            id="customer-source"
            {...register("source")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          >
            <option value="">Select source</option>
            {(Object.keys(CUSTOMER_SOURCE_LABELS) as CustomerSource[]).map(
              (source) => (
                <option key={source} value={source}>
                  {CUSTOMER_SOURCE_LABELS[source]}
                </option>
              ),
            )}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="customer-source-detail"
            className="block text-sm font-medium text-gray-700"
          >
            Source Detail
          </label>
          <input
            id="customer-source-detail"
            type="text"
            placeholder="e.g. Instagram Ads, Shopee"
            {...register("sourceDetail")}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
        </div>
      </div>

      {/* Tags */}
      <div className="space-y-2 border-t border-gray-100 pt-4">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
          <TagIcon className="h-4 w-4 text-gray-400" aria-hidden="true" />
          <span>Tags</span>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const selected = selectedTagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex max-w-sm gap-2 pt-1">
          <input
            type="text"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleQuickCreateTag();
              }
            }}
            placeholder="Create new tag (e.g. VIP)"
            aria-label="New tag name"
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
          <LoadingButton
            type="button"
            variant="secondary"
            isPending={createTag.isPending}
            loadingText="Adding..."
            disabled={!newTagName.trim()}
            onClick={handleQuickCreateTag}
            className="px-3 py-1.5 text-xs"
          >
            <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Add
          </LoadingButton>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-gray-100 pt-4">
        <LoadingButton
          type="button"
          variant="secondary"
          disabled={isSubmitting}
          onClick={() => unsaved.confirmNavigation(() => router.push(cancelHref))}
        >
          Cancel
        </LoadingButton>
        <LoadingButton
          type="submit"
          isPending={isSubmitting}
          loadingText="Saving..."
        >
          {mode === "create" ? "Save Customer" : "Save Changes"}
        </LoadingButton>
      </div>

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
    </form>
  );
}
