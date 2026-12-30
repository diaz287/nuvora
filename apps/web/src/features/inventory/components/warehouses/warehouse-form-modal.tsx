"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { AlertCircle } from "lucide-react";
import { LoadingButton } from "@/components/ui/loading-button";
import { Modal } from "@/components/ui/modal";
import { isApiClientError } from "@/lib/api/errors";
import {
  useCreateWarehouse,
  useUpdateWarehouse,
} from "../../hooks/use-warehouses";
import {
  warehouseFormSchema,
  type WarehouseFormValues,
} from "../../schemas/inventory-schema";
import type { Warehouse } from "../../types/inventory.types";
import { normalizeWarehouseCode } from "../../utils/normalize-warehouse-code";

interface WarehouseFormModalProps {
  open: boolean;
  warehouse: Warehouse | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function WarehouseFormModal({
  open,
  warehouse,
  onClose,
  onSuccess,
}: WarehouseFormModalProps) {
  const isEditing = Boolean(warehouse);
  const [serverError, setServerError] = useState<string | null>(null);

  const createMutation = useCreateWarehouse();
  const updateMutation = useUpdateWarehouse();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    control,
    setError,
    formState: { errors },
  } = useForm<WarehouseFormValues>({
    resolver: zodResolver(warehouseFormSchema),
    defaultValues: {
      name: "",
      code: "",
      address: "",
      description: "",
      status: "ACTIVE",
    },
  });

  const codeValue = useWatch({ control, name: "code" });
  const normalizedPreview = normalizeWarehouseCode(codeValue);

  useEffect(() => {
    if (!open) return;
    reset({
      name: warehouse?.name ?? "",
      code: warehouse?.code ?? "",
      address: warehouse?.address ?? "",
      description: warehouse?.description ?? "",
      status: warehouse?.status ?? "ACTIVE",
    });
  }, [open, warehouse, reset]);

  const handleClose = () => {
    if (isPending) return;
    setServerError(null);
    onClose();
  };

  const applyServerErrors = (err: unknown) => {
    if (!isApiClientError(err)) {
      setServerError("Unable to save warehouse. Please try again.");
      return;
    }

    setServerError(err.message);
    if (err.errors) {
      for (const fieldErr of err.errors) {
        if (
          fieldErr.field === "name" ||
          fieldErr.field === "code" ||
          fieldErr.field === "address" ||
          fieldErr.field === "description" ||
          fieldErr.field === "status"
        ) {
          setError(fieldErr.field, { message: fieldErr.message });
        }
      }
    }
  };

  const onSubmit = async (values: WarehouseFormValues) => {
    setServerError(null);
    const trimmedName = values.name.trim();
    const normalizedCode = normalizeWarehouseCode(values.code);
    const trimmedAddress = values.address?.trim() ?? "";
    const trimmedDescription = values.description?.trim() ?? "";

    try {
      if (warehouse) {
        await updateMutation.mutateAsync({
          warehouseId: warehouse.id,
          payload: {
            name: trimmedName,
            code: normalizedCode,
            address: trimmedAddress || null,
            description: trimmedDescription || null,
            status: values.status,
          },
        });
        onSuccess(`Warehouse "${trimmedName}" updated.`);
      } else {
        await createMutation.mutateAsync({
          name: trimmedName,
          ...(normalizedCode ? { code: normalizedCode } : {}),
          ...(trimmedAddress ? { address: trimmedAddress } : {}),
          ...(trimmedDescription ? { description: trimmedDescription } : {}),
          status: values.status,
        });
        onSuccess(`Warehouse "${trimmedName}" created.`);
      }
      onClose();
    } catch (err: unknown) {
      applyServerErrors(err);
    }
  };

  return (
    <Modal
      open={open}
      title={isEditing ? "Edit Warehouse" : "New Warehouse"}
      description={
        isEditing
          ? "Update warehouse information. Warehouse codes are automatically uppercased."
          : "Add a storage location to track stock balances per warehouse."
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
            htmlFor="warehouse-name"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Warehouse Name <span className="text-red-500">*</span>
          </label>
          <input
            id="warehouse-name"
            type="text"
            autoComplete="off"
            placeholder="e.g. Main Warehouse"
            disabled={isPending}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "warehouse-name-error" : undefined}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
            {...register("name")}
          />
          {errors.name && (
            <p
              id="warehouse-name-error"
              role="alert"
              className="mt-1 text-xs text-red-600"
            >
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="warehouse-code"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Code
            </label>
            <input
              id="warehouse-code"
              type="text"
              autoComplete="off"
              placeholder="e.g. main-01"
              disabled={isPending}
              aria-invalid={Boolean(errors.code)}
              aria-describedby="warehouse-code-hint"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm uppercase text-gray-900 placeholder:normal-case placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
              {...register("code")}
            />
            <p
              id="warehouse-code-hint"
              className="mt-1 text-xs text-gray-500"
            >
              {normalizedPreview
                ? `Saved as: ${normalizedPreview}`
                : "Optional. Trimmed and converted to uppercase."}
            </p>
            {errors.code && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.code.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="warehouse-status"
              className="mb-1 block text-sm font-medium text-gray-700"
            >
              Status
            </label>
            <select
              id="warehouse-status"
              disabled={isPending}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
              {...register("status")}
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            {errors.status && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.status.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="warehouse-address"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Address
          </label>
          <input
            id="warehouse-address"
            type="text"
            placeholder="Street, city, postal code"
            disabled={isPending}
            aria-invalid={Boolean(errors.address)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
            {...register("address")}
          />
          {errors.address && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {errors.address.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="warehouse-description"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Description
          </label>
          <textarea
            id="warehouse-description"
            rows={2}
            placeholder="Optional notes about this location..."
            disabled={isPending}
            aria-invalid={Boolean(errors.description)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:bg-gray-50 disabled:text-gray-500"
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
            loadingText={isEditing ? "Saving..." : "Creating..."}
          >
            {isEditing ? "Save Changes" : "Create Warehouse"}
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
}
