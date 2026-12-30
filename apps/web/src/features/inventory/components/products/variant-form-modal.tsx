"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { AlertCircle } from "lucide-react";
import { LoadingButton } from "@/components/ui/loading-button";
import { Modal } from "@/components/ui/modal";
import { isApiClientError } from "@/lib/api/errors";
import { useAddVariant, useUpdateVariant } from "../../hooks/use-products";
import {
  variantFormSchema,
  type VariantFormValues,
} from "../../schemas/inventory-schema";
import type {
  ProductVariant,
  UpdateProductVariantPayload,
} from "../../types/inventory.types";
import {
  normalizeBarcode,
  normalizeSku,
} from "../../utils/normalize-product-codes";

interface VariantFormModalProps {
  open: boolean;
  productId: string;
  variant: ProductVariant | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function VariantFormModal({
  open,
  productId,
  variant,
  onClose,
  onSuccess,
}: VariantFormModalProps) {
  const isEditing = Boolean(variant);
  const [serverError, setServerError] = useState<string | null>(null);

  const addMutation = useAddVariant();
  const updateMutation = useUpdateVariant();
  const isPending = addMutation.isPending || updateMutation.isPending;

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<VariantFormValues>({
    resolver: zodResolver(variantFormSchema),
    defaultValues: {
      name: "",
      sku: "",
      barcode: "",
      sellingPrice: "0",
      minStock: "0",
      isDefault: false,
      status: "ACTIVE",
    },
  });

  const skuValue = useWatch({ control, name: "sku" });
  const skuPreview = normalizeSku(skuValue ?? "");
  const isLockedDefault = Boolean(variant?.isDefault);

  useEffect(() => {
    if (!open) return;
    reset({
      name: variant?.name ?? "",
      sku: variant?.sku ?? "",
      barcode: variant?.barcode ?? "",
      sellingPrice: variant?.sellingPrice ?? "0",
      minStock: variant?.minStock ?? "0",
      isDefault: variant?.isDefault ?? false,
      status: variant?.status ?? "ACTIVE",
    });
  }, [open, variant, reset]);

  const handleClose = () => {
    if (isPending) return;
    setServerError(null);
    onClose();
  };

  const applyServerErrors = (err: unknown) => {
    if (!isApiClientError(err)) {
      setServerError("Unable to save variant. Please try again.");
      return;
    }

    setServerError(err.message);
    if (err.errors) {
      for (const fieldErr of err.errors) {
        if (
          fieldErr.field === "name" ||
          fieldErr.field === "sku" ||
          fieldErr.field === "barcode" ||
          fieldErr.field === "sellingPrice" ||
          fieldErr.field === "minStock" ||
          fieldErr.field === "status"
        ) {
          setError(fieldErr.field, { message: fieldErr.message });
        }
      }
    }
  };

  const onSubmit = async (values: VariantFormValues) => {
    setServerError(null);
    const nextName = values.name.trim();
    const nextSku = normalizeSku(values.sku);
    const nextBarcode = normalizeBarcode(values.barcode);
    const nextSellingPrice = values.sellingPrice.trim();
    const nextMinStock = values.minStock.trim();

    try {
      if (variant) {
        const payload: UpdateProductVariantPayload = {};
        if (nextName !== variant.name) payload.name = nextName;
        if (nextSku !== variant.sku) payload.sku = nextSku;
        if (nextBarcode !== (variant.barcode ?? null)) {
          payload.barcode = nextBarcode;
        }
        if (nextSellingPrice !== variant.sellingPrice) {
          payload.sellingPrice = nextSellingPrice;
        }
        if (nextMinStock !== variant.minStock) payload.minStock = nextMinStock;
        if (values.status !== variant.status) payload.status = values.status;
        if (!variant.isDefault && values.isDefault) {
          payload.isDefault = true;
        }

        if (Object.keys(payload).length === 0) {
          onClose();
          return;
        }

        await updateMutation.mutateAsync({
          productId,
          variantId: variant.id,
          payload,
        });
        onSuccess(`Variant "${nextName}" updated.`);
      } else {
        await addMutation.mutateAsync({
          productId,
          payload: {
            name: nextName,
            sku: nextSku,
            ...(nextBarcode ? { barcode: nextBarcode } : {}),
            sellingPrice: nextSellingPrice,
            minStock: nextMinStock,
            isDefault: values.isDefault,
            status: values.status,
          },
        });
        onSuccess(`Variant "${nextName}" created.`);
      }
      onClose();
    } catch (err: unknown) {
      applyServerErrors(err);
    }
  };

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Variant" : "Add Variant"}
      description={
        isEditing
          ? "Update variant details. SKU is automatically trimmed and uppercased."
          : "Add a new variant to this product. SKUs and barcodes must be unique across your organization."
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
            htmlFor="modal-variant-name"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Variant Name <span className="text-red-500">*</span>
          </label>
          <input
            id="modal-variant-name"
            type="text"
            placeholder="e.g. Black - Large"
            disabled={isPending}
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
              htmlFor="modal-variant-sku"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              SKU <span className="text-red-500">*</span>
            </label>
            <input
              id="modal-variant-sku"
              type="text"
              placeholder="e.g. kaos-blk-l"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm uppercase text-gray-900 placeholder:normal-case focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("sku")}
            />
            {skuPreview && (
              <p className="mt-1 text-xs text-gray-500">
                Saved as: {skuPreview}
              </p>
            )}
            {errors.sku && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.sku.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="modal-variant-barcode"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Barcode
            </label>
            <input
              id="modal-variant-barcode"
              type="text"
              placeholder="Optional"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("barcode")}
            />
            {errors.barcode && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.barcode.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="modal-variant-price"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Selling Price
            </label>
            <input
              id="modal-variant-price"
              type="text"
              inputMode="decimal"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("sellingPrice")}
            />
            {errors.sellingPrice && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.sellingPrice.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="modal-variant-min-stock"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Min Stock (org-level)
            </label>
            <input
              id="modal-variant-min-stock"
              type="text"
              inputMode="decimal"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("minStock")}
            />
            {errors.minStock && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.minStock.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="modal-variant-status"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Status
            </label>
            <select
              id="modal-variant-status"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50"
              {...register("status")}
            >
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <input
                type="checkbox"
                disabled={isPending || isLockedDefault}
                className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900 disabled:opacity-60"
                {...register("isDefault")}
              />
              <span>Default variant</span>
            </label>
            {isLockedDefault && (
              <p className="mt-1 text-[11px] text-gray-500">
                Assign another active variant as default to switch.
              </p>
            )}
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
            loadingText={isEditing ? "Saving..." : "Adding..."}
          >
            {isEditing ? "Save Changes" : "Add Variant"}
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
}
