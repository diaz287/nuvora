"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { AlertCircle } from "lucide-react";
import { LoadingButton } from "@/components/ui/loading-button";
import { Modal } from "@/components/ui/modal";
import { isApiClientError } from "@/lib/api/errors";
import { useCategories } from "../../hooks/use-categories";
import { useUpdateProduct } from "../../hooks/use-products";
import {
  updateProductFormSchema,
  type UpdateProductFormValues,
} from "../../schemas/inventory-schema";
import type {
  Product,
  UpdateProductPayload,
} from "../../types/inventory.types";

interface EditProductModalProps {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function EditProductModal({
  open,
  product,
  onClose,
  onSuccess,
}: EditProductModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const updateMutation = useUpdateProduct();
  const categoriesQuery = useCategories({
    limit: 100,
    includeArchived: false,
    sort: "name",
    order: "asc",
  });
  const categories = categoriesQuery.data?.items ?? [];
  const isPending = updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<UpdateProductFormValues>({
    resolver: zodResolver(updateProductFormSchema),
    defaultValues: {
      name: "",
      description: "",
      baseUnit: "pcs",
      categoryId: "",
      status: "ACTIVE",
    },
  });

  useEffect(() => {
    if (!open || !product) return;
    reset({
      name: product.name,
      description: product.description ?? "",
      baseUnit: product.baseUnit,
      categoryId: product.categoryId ?? "",
      status: product.status,
    });
  }, [open, product, reset]);

  const handleClose = () => {
    if (isPending) return;
    setServerError(null);
    onClose();
  };

  const applyServerErrors = (err: unknown) => {
    if (!isApiClientError(err)) {
      setServerError("Unable to update product. Please try again.");
      return;
    }

    setServerError(err.message);
    if (err.errors) {
      for (const fieldErr of err.errors) {
        if (
          fieldErr.field === "name" ||
          fieldErr.field === "description" ||
          fieldErr.field === "baseUnit" ||
          fieldErr.field === "categoryId" ||
          fieldErr.field === "status"
        ) {
          setError(fieldErr.field, { message: fieldErr.message });
        }
      }
    }
  };

  const onSubmit = async (values: UpdateProductFormValues) => {
    if (!product) return;
    setServerError(null);

    const payload: UpdateProductPayload = {};
    const nextName = values.name.trim();
    const nextDescription = values.description?.trim() || null;
    const nextBaseUnit = values.baseUnit.trim();
    const nextCategoryId = values.categoryId || null;

    if (nextName !== product.name) payload.name = nextName;
    if (nextDescription !== (product.description ?? null)) {
      payload.description = nextDescription;
    }
    if (nextBaseUnit !== product.baseUnit) payload.baseUnit = nextBaseUnit;
    if (nextCategoryId !== (product.categoryId ?? null)) {
      payload.categoryId = nextCategoryId;
    }
    if (values.status !== product.status) payload.status = values.status;

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    try {
      await updateMutation.mutateAsync({
        productId: product.id,
        payload,
      });
      onSuccess(`Product "${nextName}" updated.`);
      onClose();
    } catch (err: unknown) {
      applyServerErrors(err);
    }
  };

  return (
    <Modal
      open={open}
      title="Edit Product"
      description="Only modified fields are sent to the server."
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
            htmlFor="edit-product-name"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Product Name <span className="text-red-500">*</span>
          </label>
          <input
            id="edit-product-name"
            type="text"
            disabled={isPending}
            aria-invalid={Boolean(errors.name)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
            {...register("name")}
          />
          {errors.name && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="edit-product-category"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Category
            </label>
            <select
              id="edit-product-category"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("categoryId")}
            >
              <option value="">No category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.categoryId.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-product-base-unit"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Base Unit <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-product-base-unit"
              type="text"
              disabled={isPending}
              aria-invalid={Boolean(errors.baseUnit)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("baseUnit")}
            />
            {errors.baseUnit && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.baseUnit.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="edit-product-status"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Status
          </label>
          <select
            id="edit-product-status"
            disabled={isPending}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
            {...register("status")}
          >
            <option value="ACTIVE">Active</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="edit-product-description"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Description
          </label>
          <textarea
            id="edit-product-description"
            rows={3}
            disabled={isPending}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
            {...register("description")}
          />
          {errors.description && (
            <p role="alert" className="mt-1 text-xs text-red-600">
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
            loadingText="Saving..."
          >
            Save Changes
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
}
