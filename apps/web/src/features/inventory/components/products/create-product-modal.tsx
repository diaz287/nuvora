"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { AlertCircle, Plus, Trash2 } from "lucide-react";
import { LoadingButton } from "@/components/ui/loading-button";
import { Modal } from "@/components/ui/modal";
import { isApiClientError } from "@/lib/api/errors";
import { useCategories } from "../../hooks/use-categories";
import { useCreateProduct } from "../../hooks/use-products";
import {
  createProductFormSchema,
  type CreateProductFormValues,
} from "../../schemas/inventory-schema";
import {
  normalizeBarcode,
  normalizeSku,
} from "../../utils/normalize-product-codes";

interface CreateProductModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string, productId: string) => void;
}

const DEFAULT_VARIANT = {
  name: "Default",
  sku: "",
  barcode: "",
  sellingPrice: "0",
  minStock: "0",
  isDefault: true,
};

export function CreateProductModal({
  open,
  onClose,
  onSuccess,
}: CreateProductModalProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const createMutation = useCreateProduct();
  const categoriesQuery = useCategories({
    limit: 100,
    includeArchived: false,
    sort: "name",
    order: "asc",
  });
  const categories = categoriesQuery.data?.items ?? [];

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<CreateProductFormValues>({
    resolver: zodResolver(createProductFormSchema),
    defaultValues: {
      name: "",
      description: "",
      baseUnit: "pcs",
      categoryId: "",
      status: "ACTIVE",
      variants: [DEFAULT_VARIANT],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "variants",
  });

  const watchedVariants = useWatch({ control, name: "variants" });
  const isPending = createMutation.isPending;

  useEffect(() => {
    if (!open) return;
    reset({
      name: "",
      description: "",
      baseUnit: "pcs",
      categoryId: "",
      status: "ACTIVE",
      variants: [{ ...DEFAULT_VARIANT }],
    });
  }, [open, reset]);

  const handleClose = () => {
    if (isPending) return;
    setServerError(null);
    onClose();
  };

  const handleSelectDefault = (targetIndex: number) => {
    fields.forEach((_, idx) => {
      setValue(`variants.${idx}.isDefault`, idx === targetIndex, {
        shouldValidate: true,
      });
    });
  };

  const handleRemoveVariant = (targetIndex: number) => {
    if (fields.length <= 1) return;
    const removingDefault = Boolean(watchedVariants?.[targetIndex]?.isDefault);
    remove(targetIndex);
    if (removingDefault) {
      const nextDefaultIndex = targetIndex === 0 ? 0 : 0;
      setValue(`variants.${nextDefaultIndex}.isDefault`, true, {
        shouldValidate: true,
      });
    }
  };

  const applyServerErrors = (err: unknown) => {
    if (!isApiClientError(err)) {
      setServerError("Unable to create product. Please try again.");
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

  const onSubmit = async (values: CreateProductFormValues) => {
    setServerError(null);
    const trimmedName = values.name.trim();
    const trimmedDescription = values.description?.trim() ?? "";
    const trimmedUnit = values.baseUnit.trim();

    try {
      const created = await createMutation.mutateAsync({
        name: trimmedName,
        baseUnit: trimmedUnit,
        status: values.status,
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
        ...(values.categoryId ? { categoryId: values.categoryId } : {}),
        variants: values.variants.map((variant) => {
          const barcode = normalizeBarcode(variant.barcode);
          return {
            name: variant.name.trim(),
            sku: normalizeSku(variant.sku),
            ...(barcode ? { barcode } : {}),
            sellingPrice: variant.sellingPrice.trim(),
            minStock: variant.minStock.trim(),
            isDefault: variant.isDefault,
          };
        }),
      });
      onSuccess(`Product "${created.name}" created.`, created.id);
      onClose();
    } catch (err: unknown) {
      applyServerErrors(err);
    }
  };

  const variantsArrayError =
    typeof errors.variants?.message === "string"
      ? errors.variants.message
      : errors.variants?.root?.message;

  return (
    <Modal
      open={open}
      title="New Product"
      description="Create a simple product with one default variant or add multiple variants. SKUs are normalized to uppercase."
      onClose={handleClose}
      closeDisabled={isPending}
      maxWidthClassName="max-w-3xl"
    >
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="max-h-[75vh] space-y-5 overflow-y-auto pr-1"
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

        {/* Product Info */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="product-name"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Product Name <span className="text-red-500">*</span>
            </label>
            <input
              id="product-name"
              type="text"
              autoComplete="off"
              placeholder="e.g. Kopi Arabika"
              disabled={isPending}
              aria-invalid={Boolean(errors.name)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("name")}
            />
            {errors.name && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="product-category"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Category
            </label>
            <select
              id="product-category"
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="product-base-unit"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Base Unit <span className="text-red-500">*</span>
              </label>
              <input
                id="product-base-unit"
                type="text"
                placeholder="e.g. pcs, kg"
                disabled={isPending}
                aria-invalid={Boolean(errors.baseUnit)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
                {...register("baseUnit")}
              />
              {errors.baseUnit && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.baseUnit.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="product-status"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Status
              </label>
              <select
                id="product-status"
                disabled={isPending}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
                {...register("status")}
              >
                <option value="ACTIVE">Active</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="product-description"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Description
            </label>
            <textarea
              id="product-description"
              rows={2}
              placeholder="Optional description..."
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("description")}
            />
            {errors.description && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.description.message}
              </p>
            )}
          </div>
        </div>

        {/* Variants */}
        <div className="space-y-3 border-t border-gray-200 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Variants ({fields.length})
              </h3>
              <p className="text-xs text-gray-500">
                Every product needs at least one variant and exactly one default
                variant.
              </p>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                append({
                  name: "",
                  sku: "",
                  barcode: "",
                  sellingPrice: "0",
                  minStock: "0",
                  isDefault: false,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Variant
            </button>
          </div>

          {variantsArrayError && (
            <p role="alert" className="text-xs text-red-600">
              {variantsArrayError}
            </p>
          )}

          <div className="space-y-3">
            {fields.map((field, index) => {
              const skuPreview = normalizeSku(
                watchedVariants?.[index]?.sku ?? "",
              );
              const isDefault = Boolean(watchedVariants?.[index]?.isDefault);
              const rowErrors = errors.variants?.[index];

              return (
                <div
                  key={field.id}
                  className="space-y-3 rounded-lg border border-gray-200 bg-gray-50/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-700">
                      <input
                        type="radio"
                        name="default-variant-selector"
                        checked={isDefault}
                        disabled={isPending}
                        onChange={() => handleSelectDefault(index)}
                        className="h-4 w-4 border-gray-300 text-gray-900 focus:ring-gray-900"
                      />
                      <span>
                        Variant {index + 1}
                        {isDefault ? " (Default)" : ""}
                      </span>
                    </label>

                    {fields.length > 1 && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRemoveVariant(index)}
                        aria-label={`Remove variant ${index + 1}`}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label
                        htmlFor={`variant-name-${index}`}
                        className="mb-1 block text-xs font-medium text-gray-700"
                      >
                        Variant Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`variant-name-${index}`}
                        type="text"
                        placeholder="e.g. Default or Black - M"
                        disabled={isPending}
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                        {...register(`variants.${index}.name`)}
                      />
                      {rowErrors?.name && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {rowErrors.name.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`variant-sku-${index}`}
                        className="mb-1 block text-xs font-medium text-gray-700"
                      >
                        SKU <span className="text-red-500">*</span>
                      </label>
                      <input
                        id={`variant-sku-${index}`}
                        type="text"
                        placeholder="e.g. kopi-001"
                        disabled={isPending}
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-mono text-sm uppercase text-gray-900 placeholder:normal-case focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                        {...register(`variants.${index}.sku`)}
                      />
                      {skuPreview && (
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          Saved as: {skuPreview}
                        </p>
                      )}
                      {rowErrors?.sku && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {rowErrors.sku.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`variant-barcode-${index}`}
                        className="mb-1 block text-xs font-medium text-gray-700"
                      >
                        Barcode
                      </label>
                      <input
                        id={`variant-barcode-${index}`}
                        type="text"
                        placeholder="Optional"
                        disabled={isPending}
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-mono text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                        {...register(`variants.${index}.barcode`)}
                      />
                      {rowErrors?.barcode && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {rowErrors.barcode.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`variant-price-${index}`}
                        className="mb-1 block text-xs font-medium text-gray-700"
                      >
                        Selling Price
                      </label>
                      <input
                        id={`variant-price-${index}`}
                        type="text"
                        inputMode="decimal"
                        placeholder="0.00"
                        disabled={isPending}
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-mono text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                        {...register(`variants.${index}.sellingPrice`)}
                      />
                      {rowErrors?.sellingPrice && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {rowErrors.sellingPrice.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`variant-min-stock-${index}`}
                        className="mb-1 block text-xs font-medium text-gray-700"
                      >
                        Min Stock (org-level)
                      </label>
                      <input
                        id={`variant-min-stock-${index}`}
                        type="text"
                        inputMode="decimal"
                        placeholder="0.000"
                        disabled={isPending}
                        className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 font-mono text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
                        {...register(`variants.${index}.minStock`)}
                      />
                      {rowErrors?.minStock && (
                        <p role="alert" className="mt-1 text-xs text-red-600">
                          {rowErrors.minStock.message}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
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
            loadingText="Creating..."
          >
            Create Product
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
}
