"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertCircle } from "lucide-react";
import { LoadingButton } from "@/components/ui/loading-button";
import { Modal } from "@/components/ui/modal";
import { isApiClientError } from "@/lib/api/errors";
import {
  useCreateCategory,
  useUpdateCategory,
} from "../../hooks/use-categories";
import {
  categoryFormSchema,
  type CategoryFormValues,
} from "../../schemas/inventory-schema";
import type { Category } from "../../types/inventory.types";

interface CategoryFormModalProps {
  open: boolean;
  category: Category | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function CategoryFormModal({
  open,
  category,
  onClose,
  onSuccess,
}: CategoryFormModalProps) {
  const isEditing = Boolean(category);
  const [serverError, setServerError] = useState<string | null>(null);

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      name: category?.name ?? "",
      description: category?.description ?? "",
    });
  }, [open, category, reset]);

  const handleClose = () => {
    if (isPending) return;
    setServerError(null);
    onClose();
  };

  const applyServerErrors = (err: unknown) => {
    if (!isApiClientError(err)) {
      setServerError("Unable to save category. Please try again.");
      return;
    }

    setServerError(err.message);
    if (err.errors) {
      for (const fieldErr of err.errors) {
        if (fieldErr.field === "name" || fieldErr.field === "description") {
          setError(fieldErr.field, { message: fieldErr.message });
        }
      }
    }
  };

  const onSubmit = async (values: CategoryFormValues) => {
    setServerError(null);
    const trimmedName = values.name.trim();
    const trimmedDescription = values.description?.trim() ?? "";

    try {
      if (category) {
        await updateMutation.mutateAsync({
          categoryId: category.id,
          payload: {
            name: trimmedName,
            description: trimmedDescription || null,
          },
        });
        onSuccess(`Category "${trimmedName}" updated.`);
      } else {
        await createMutation.mutateAsync({
          name: trimmedName,
          ...(trimmedDescription ? { description: trimmedDescription } : {}),
        });
        onSuccess(`Category "${trimmedName}" created.`);
      }
      onClose();
    } catch (err: unknown) {
      applyServerErrors(err);
    }
  };

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Category" : "New Category"}
      description={
        isEditing
          ? "Update category details for your inventory catalog."
          : "Create a category to organize products in your organization."
      }
      onClose={handleClose}
      closeDisabled={isPending}
    >
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="space-y-4"
        noValidate
      >
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{serverError}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="category-name"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Category Name <span className="text-red-500">*</span>
          </label>
          <input
            id="category-name"
            type="text"
            autoComplete="off"
            placeholder="e.g. Beverages"
            disabled={isPending}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "category-name-error" : undefined}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
            {...register("name")}
          />
          {errors.name && (
            <p
              id="category-name-error"
              role="alert"
              className="mt-1 text-xs text-red-600"
            >
              {errors.name.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="category-description"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Description
          </label>
          <textarea
            id="category-description"
            rows={3}
            placeholder="Optional notes about products in this category..."
            disabled={isPending}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "category-description-error" : undefined
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
            {...register("description")}
          />
          {errors.description && (
            <p
              id="category-description-error"
              role="alert"
              className="mt-1 text-xs text-red-600"
            >
              {errors.description.message}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-gray-100 pt-4">
          <LoadingButton
            variant="secondary"
            disabled={isPending}
            onClick={handleClose}
          >
            Cancel
          </LoadingButton>
          <LoadingButton
            type="submit"
            isPending={isPending}
            loadingText={isEditing ? "Saving..." : "Creating..."}
          >
            {isEditing ? "Save Changes" : "Create Category"}
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
}
