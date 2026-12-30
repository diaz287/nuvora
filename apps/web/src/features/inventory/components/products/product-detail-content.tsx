"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Pencil,
  Plus,
  Star,
  X,
} from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadingButton } from "@/components/ui/loading-button";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";
import {
  useArchiveProduct,
  useArchiveVariant,
  useProduct,
  useUpdateVariant,
} from "../../hooks/use-products";
import type { ProductVariant } from "../../types/inventory.types";
import {
  formatQuantity,
  formatSellingPrice,
} from "../../utils/format-quantity";
import { ProductStatusBadge } from "../inventory-badges";
import { EditProductModal } from "./edit-product-modal";
import { VariantFormModal } from "./variant-form-modal";

interface ProductDetailContentProps {
  productId: string;
}

export function ProductDetailContent({ productId }: ProductDetailContentProps) {
  const router = useRouter();
  const { toast } = useToast();

  const productQuery = useProduct(productId);
  const archiveProductMutation = useArchiveProduct();
  const archiveVariantMutation = useArchiveVariant();
  const updateVariantMutation = useUpdateVariant();

  const [editProductOpen, setEditProductOpen] = useState(false);
  const [archiveProductOpen, setArchiveProductOpen] = useState(false);
  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(
    null,
  );
  const [archivingVariant, setArchivingVariant] =
    useState<ProductVariant | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (productQuery.isLoading) {
    return (
      <div className="space-y-4">
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (productQuery.isError || !productQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          href="/inventory/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Products
        </Link>
        <ApiError
          error={productQuery.error}
          onRetry={() => void productQuery.refetch()}
        />
      </div>
    );
  }

  const product = productQuery.data;
  const activeVariantsCount = product.variants.filter(
    (v) => v.status === "ACTIVE",
  ).length;

  const handleSetDefault = async (variant: ProductVariant) => {
    setActionError(null);
    try {
      await updateVariantMutation.mutateAsync({
        productId: product.id,
        variantId: variant.id,
        payload: { isDefault: true },
      });
      toast({
        variant: "success",
        title: "Default variant updated",
        description: `"${variant.name}" is now the default variant.`,
      });
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to set default variant. Please try again.";
      setActionError(message);
      toast({
        variant: "error",
        title: "Update failed",
        description: message,
      });
    }
  };

  const handleConfirmArchiveProduct = async () => {
    setActionError(null);
    try {
      await archiveProductMutation.mutateAsync(product.id);
      toast({
        variant: "success",
        title: "Product archived",
        description: `"${product.name}" has been archived.`,
      });
      setArchiveProductOpen(false);
      router.push("/inventory/products");
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to archive product. Please try again.";
      setActionError(message);
      setArchiveProductOpen(false);
      toast({
        variant: "error",
        title: "Archive rejected",
        description: message,
      });
    }
  };

  const handleConfirmArchiveVariant = async () => {
    if (!archivingVariant) return;
    setActionError(null);
    try {
      await archiveVariantMutation.mutateAsync({
        productId: product.id,
        variantId: archivingVariant.id,
      });
      toast({
        variant: "success",
        title: "Variant archived",
        description: `"${archivingVariant.name}" has been archived.`,
      });
      setArchivingVariant(null);
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to archive variant. Please try again.";
      setActionError(message);
      setArchivingVariant(null);
      toast({
        variant: "error",
        title: "Archive rejected",
        description: message,
      });
    }
  };

  const getArchiveDisabledReason = (variant: ProductVariant): string | null => {
    if (variant.status === "ACTIVE" && activeVariantsCount <= 1) {
      return "Cannot archive the only active variant. Archive the product instead.";
    }
    if (variant.isDefault) {
      return "Assign another active default variant first.";
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/inventory/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Products
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-gray-900">{product.name}</h2>
            <ProductStatusBadge status={product.status} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LoadingButton
            variant="secondary"
            onClick={() => {
              setActionError(null);
              setEditProductOpen(true);
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit Product
            </span>
          </LoadingButton>
          <LoadingButton
            variant="destructive"
            onClick={() => {
              setActionError(null);
              setArchiveProductOpen(true);
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive Product
            </span>
          </LoadingButton>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="rounded p-0.5 text-red-500 hover:bg-red-100 hover:text-red-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Product Info */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-900">
          Product Information
        </h3>
        <dl className="mt-3 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-gray-500">
              Category
            </dt>
            <dd className="mt-1 text-gray-900">
              {product.category?.name ?? "Uncategorized"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-gray-500">
              Base Unit
            </dt>
            <dd className="mt-1 text-gray-900">{product.baseUnit}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-gray-500">
              Variants
            </dt>
            <dd className="mt-1 font-mono text-gray-900">
              {product.variants.length} ({activeVariantsCount} active)
            </dd>
          </div>
          <div className="sm:col-span-3">
            <dt className="text-xs font-medium uppercase tracking-wider text-gray-500">
              Description
            </dt>
            <dd className="mt-1 text-gray-700">
              {product.description ?? "No description provided."}
            </dd>
          </div>
        </dl>
      </section>

      {/* Variants */}
      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Variants</h3>
            <p className="text-xs text-gray-500">
              Minimum stock thresholds apply at the organization level across
              all active warehouses. Stock quantities are managed in the Stock
              module.
            </p>
          </div>
          <LoadingButton
            onClick={() => {
              setActionError(null);
              setEditingVariant(null);
              setVariantModalOpen(true);
            }}
            className="w-fit"
          >
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Variant
            </span>
          </LoadingButton>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-hidden rounded-lg border border-gray-200 md:block">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Variant
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    SKU
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Barcode
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Selling Price
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Min Stock
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Status
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {product.variants.map((variant) => {
                  const archiveReason = getArchiveDisabledReason(variant);
                  const canSetDefault =
                    !variant.isDefault && variant.status === "ACTIVE";

                  return (
                    <tr
                      key={variant.id}
                      className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900">
                            {variant.name}
                          </span>
                          {variant.isDefault && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                              <Star className="h-3 w-3" aria-hidden="true" />
                              Default
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-700">
                        {variant.sku}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">
                        {variant.barcode ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-900">
                        {formatSellingPrice(variant.sellingPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-700">
                        {formatQuantity(variant.minStock)}
                      </td>
                      <td className="px-4 py-3">
                        <ProductStatusBadge status={variant.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canSetDefault && (
                            <button
                              type="button"
                              disabled={updateVariantMutation.isPending}
                              onClick={() => void handleSetDefault(variant)}
                              aria-label={`Set ${variant.name} as default`}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50 disabled:opacity-50"
                            >
                              <Star
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setEditingVariant(variant);
                              setVariantModalOpen(true);
                            }}
                            aria-label={`Edit ${variant.name}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100"
                          >
                            <Pencil
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(archiveReason)}
                            title={archiveReason ?? undefined}
                            onClick={() => {
                              setActionError(null);
                              setArchivingVariant(variant);
                            }}
                            aria-label={`Archive ${variant.name}`}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Archive
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Archive
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-2.5 md:hidden">
          {product.variants.map((variant) => {
            const archiveReason = getArchiveDisabledReason(variant);
            const canSetDefault =
              !variant.isDefault && variant.status === "ACTIVE";

            return (
              <div
                key={variant.id}
                className="rounded-lg border border-gray-200 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-medium text-gray-900">
                        {variant.name}
                      </p>
                      {variant.isDefault && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-gray-500">
                      {variant.sku}
                      {variant.barcode ? ` · ${variant.barcode}` : ""}
                    </p>
                  </div>
                  <ProductStatusBadge status={variant.status} />
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-gray-100 pt-2 text-xs">
                  <div>
                    <span className="text-gray-500">Price: </span>
                    <span className="font-mono text-gray-900">
                      {formatSellingPrice(variant.sellingPrice)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500">Min: </span>
                    <span className="font-mono text-gray-900">
                      {formatQuantity(variant.minStock)}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-end gap-3 border-t border-gray-100 pt-2 text-xs">
                  {canSetDefault && (
                    <button
                      type="button"
                      disabled={updateVariantMutation.isPending}
                      onClick={() => void handleSetDefault(variant)}
                      className="font-medium text-indigo-700 hover:text-indigo-800"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActionError(null);
                      setEditingVariant(variant);
                      setVariantModalOpen(true);
                    }}
                    className="font-medium text-gray-700 hover:text-gray-900"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(archiveReason)}
                    title={archiveReason ?? undefined}
                    onClick={() => {
                      setActionError(null);
                      setArchivingVariant(variant);
                    }}
                    className="font-medium text-red-600 hover:text-red-700 disabled:opacity-40"
                  >
                    Archive
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <EditProductModal
        open={editProductOpen}
        product={product}
        onClose={() => setEditProductOpen(false)}
        onSuccess={(message) => {
          toast({
            variant: "success",
            title: "Product updated",
            description: message,
          });
        }}
      />

      <VariantFormModal
        open={variantModalOpen}
        productId={product.id}
        variant={editingVariant}
        onClose={() => setVariantModalOpen(false)}
        onSuccess={(message) => {
          toast({
            variant: "success",
            title: editingVariant ? "Variant updated" : "Variant added",
            description: message,
          });
        }}
      />

      <ConfirmDialog
        open={archiveProductOpen}
        title={`Archive "${product.name}"?`}
        description="This will archive the product and all of its variants. The server will reject this action if any variant still holds positive stock."
        confirmLabel="Archive Product"
        cancelLabel="Cancel"
        destructive={true}
        isPending={archiveProductMutation.isPending}
        onConfirm={handleConfirmArchiveProduct}
        onCancel={() => {
          if (!archiveProductMutation.isPending) setArchiveProductOpen(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(archivingVariant)}
        title={`Archive "${archivingVariant?.name ?? ""}"?`}
        description="This variant will be archived and unavailable for new stock operations. The server will reject this action if the variant still holds positive stock."
        confirmLabel="Archive Variant"
        cancelLabel="Cancel"
        destructive={true}
        isPending={archiveVariantMutation.isPending}
        onConfirm={handleConfirmArchiveVariant}
        onCancel={() => {
          if (!archiveVariantMutation.isPending) setArchivingVariant(null);
        }}
      />
    </div>
  );
}
