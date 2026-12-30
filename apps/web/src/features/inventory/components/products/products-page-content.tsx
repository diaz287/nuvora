"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Archive,
  Eye,
  Package,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingButton } from "@/components/ui/loading-button";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";
import { useCategories } from "../../hooks/use-categories";
import { useArchiveProduct, useProducts } from "../../hooks/use-products";
import type {
  Product,
  ProductQueryParams,
  ProductStatus,
} from "../../types/inventory.types";
import { ProductStatusBadge } from "../inventory-badges";
import { CreateProductModal } from "./create-product-modal";
import { EditProductModal } from "./edit-product-modal";

const DEFAULT_PARAMS: ProductQueryParams = {
  page: 1,
  limit: 20,
  sort: "createdAt",
  order: "desc",
  includeArchived: false,
};

type SortOption = "createdAt-desc" | "createdAt-asc" | "name-asc" | "name-desc";

function parseSortOption(value: SortOption): {
  sort: ProductQueryParams["sort"];
  order: ProductQueryParams["order"];
} {
  switch (value) {
    case "createdAt-asc":
      return { sort: "createdAt", order: "asc" };
    case "name-asc":
      return { sort: "name", order: "asc" };
    case "name-desc":
      return { sort: "name", order: "desc" };
    default:
      return { sort: "createdAt", order: "desc" };
  }
}

export function ProductsPageContent() {
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("createdAt-desc");
  const [params, setParams] = useState<ProductQueryParams>(DEFAULT_PARAMS);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [archivingProduct, setArchivingProduct] = useState<Product | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setParams((prev) => {
        const nextSearch = searchInput.trim() || undefined;
        if (prev.search === nextSearch) return prev;
        return { ...prev, search: nextSearch, page: 1 };
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const productsQuery = useProducts(params);
  const categoriesQuery = useCategories({
    limit: 100,
    includeArchived: false,
    sort: "name",
    order: "asc",
  });
  const archiveMutation = useArchiveProduct();

  const items = productsQuery.data?.items ?? [];
  const categories = categoriesQuery.data?.items ?? [];
  const pagination = productsQuery.data?.pagination;
  const isFiltered = Boolean(
    searchInput.trim() ||
      params.categoryId ||
      params.status ||
      params.includeArchived ||
      sortOption !== "createdAt-desc",
  );

  const handleResetFilters = () => {
    setSearchInput("");
    setSortOption("createdAt-desc");
    setParams(DEFAULT_PARAMS);
  };

  const handleSortChange = (value: SortOption) => {
    setSortOption(value);
    const next = parseSortOption(value);
    setParams((prev) => ({ ...prev, ...next, page: 1 }));
  };

  const handleConfirmArchive = async () => {
    if (!archivingProduct) return;
    setActionError(null);

    try {
      await archiveMutation.mutateAsync(archivingProduct.id);
      toast({
        variant: "success",
        title: "Product archived",
        description: `"${archivingProduct.name}" and its variants have been archived.`,
      });
      setArchivingProduct(null);
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to archive product. Please try again.";
      setActionError(message);
      setArchivingProduct(null);
      toast({
        variant: "error",
        title: "Archive rejected",
        description: message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Products</h2>
          <p className="text-sm text-gray-500">
            Manage product catalogs and variants. Archiving a product is
            rejected by the server if positive stock remains.
          </p>
        </div>
        <LoadingButton
          onClick={() => {
            setActionError(null);
            setCreateOpen(true);
          }}
          className="w-fit"
        >
          <span className="inline-flex items-center gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Product
          </span>
        </LoadingButton>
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

      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        {/* Filters */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                type="search"
                maxLength={150}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search product name, SKU, or barcode..."
                aria-label="Search products"
                className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
            </div>

            <select
              value={params.categoryId ?? ""}
              onChange={(e) =>
                setParams((prev) => ({
                  ...prev,
                  categoryId: e.target.value || undefined,
                  page: 1,
                }))
              }
              aria-label="Filter products by category"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-3"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={params.status ?? ""}
              onChange={(e) =>
                setParams((prev) => ({
                  ...prev,
                  status: (e.target.value as ProductStatus | "") || undefined,
                  page: 1,
                }))
              }
              aria-label="Filter products by status"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-2"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              value={sortOption}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              aria-label="Sort products"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-2"
            >
              <option value="createdAt-desc">Newest first</option>
              <option value="createdAt-asc">Oldest first</option>
              <option value="name-asc">Name (A–Z)</option>
              <option value="name-desc">Name (Z–A)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={Boolean(params.includeArchived)}
                onChange={(e) =>
                  setParams((prev) => ({
                    ...prev,
                    includeArchived: e.target.checked,
                    page: 1,
                  }))
                }
                className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-900"
              />
              <span>Include archived</span>
            </label>

            {isFiltered && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        {productsQuery.isLoading ? (
          <TableSkeleton rows={5} />
        ) : productsQuery.isError ? (
          <ApiError
            error={productsQuery.error}
            onRetry={() => void productsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title={
              searchInput.trim() ||
              params.categoryId ||
              params.status ||
              params.includeArchived
                ? "No matching products"
                : "No products yet"
            }
            description={
              searchInput.trim() ||
              params.categoryId ||
              params.status ||
              params.includeArchived
                ? "Try adjusting your search query or product filters."
                : "Create your first product with one or more variants."
            }
            action={
              searchInput.trim() ||
              params.categoryId ||
              params.status ||
              params.includeArchived
                ? { label: "Clear Filters", onClick: handleResetFilters }
                : { label: "New Product", onClick: () => setCreateOpen(true) }
            }
            className="py-10"
          />
        ) : (
          <div className="space-y-3">
            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-lg border border-gray-200 md:block">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Product
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Category
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Default SKU
                      </th>
                      <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Variants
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
                    {items.map((product) => {
                      const isArchived = Boolean(product.deletedAt);
                      const defaultVariant =
                        product.variants.find((v) => v.isDefault) ??
                        product.variants[0];

                      return (
                        <tr
                          key={product.id}
                          className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                        >
                          <td className="px-4 py-3">
                            {isArchived ? (
                              <span className="font-medium text-gray-700">
                                {product.name}
                              </span>
                            ) : (
                              <Link
                                href={`/inventory/products/${product.id}`}
                                className="font-medium text-gray-900 hover:underline"
                              >
                                {product.name}
                              </Link>
                            )}
                            <p className="text-xs text-gray-500">
                              Unit: {product.baseUnit}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {product.category?.name ?? "—"}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">
                            {defaultVariant?.sku ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-gray-700">
                            {product.variants.length}
                          </td>
                          <td className="px-4 py-3">
                            <ProductStatusBadge
                              status={product.status}
                              archived={isArchived}
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isArchived ? (
                              <span className="text-xs text-gray-400">
                                Read-only
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <Link
                                  href={`/inventory/products/${product.id}`}
                                  aria-label={`View ${product.name}`}
                                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100"
                                >
                                  <Eye
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  View
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionError(null);
                                    setEditingProduct(product);
                                  }}
                                  aria-label={`Edit ${product.name}`}
                                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionError(null);
                                    setArchivingProduct(product);
                                  }}
                                  aria-label={`Archive ${product.name}`}
                                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                                >
                                  <Archive
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Archive
                                </button>
                              </div>
                            )}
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
              {items.map((product) => {
                const isArchived = Boolean(product.deletedAt);
                const defaultVariant =
                  product.variants.find((v) => v.isDefault) ??
                  product.variants[0];

                return (
                  <div
                    key={product.id}
                    className="rounded-lg border border-gray-200 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {isArchived ? (
                          <p className="truncate text-sm font-medium text-gray-700">
                            {product.name}
                          </p>
                        ) : (
                          <Link
                            href={`/inventory/products/${product.id}`}
                            className="block truncate text-sm font-medium text-gray-900 hover:underline"
                          >
                            {product.name}
                          </Link>
                        )}
                        <p className="truncate text-xs text-gray-500">
                          {product.category?.name ?? "No category"} ·{" "}
                          {product.baseUnit}
                        </p>
                      </div>
                      <ProductStatusBadge
                        status={product.status}
                        archived={isArchived}
                      />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs">
                      <span className="text-gray-500">
                        {product.variants.length} variant(s)
                        {defaultVariant ? (
                          <>
                            {" "}
                            ·{" "}
                            <span className="font-mono text-gray-700">
                              {defaultVariant.sku}
                            </span>
                          </>
                        ) : null}
                      </span>
                      {!isArchived && (
                        <div className="inline-flex items-center gap-2.5">
                          <Link
                            href={`/inventory/products/${product.id}`}
                            className="font-medium text-gray-700 hover:text-gray-900"
                          >
                            View
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setEditingProduct(product);
                            }}
                            className="font-medium text-gray-700 hover:text-gray-900"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setArchivingProduct(product);
                            }}
                            className="font-medium text-red-600 hover:text-red-700"
                          >
                            Archive
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {pagination && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                onPageChange={(page) =>
                  setParams((prev) => ({ ...prev, page }))
                }
              />
            )}
          </div>
        )}
      </section>

      <CreateProductModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={(message) => {
          toast({
            variant: "success",
            title: "Product created",
            description: message,
          });
        }}
      />

      <EditProductModal
        open={Boolean(editingProduct)}
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onSuccess={(message) => {
          toast({
            variant: "success",
            title: "Product updated",
            description: message,
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(archivingProduct)}
        title={`Archive "${archivingProduct?.name ?? ""}"?`}
        description="This will archive the product and all of its variants (not permanently deleted). The server will reject this action if any variant still holds positive stock."
        confirmLabel="Archive Product"
        cancelLabel="Cancel"
        destructive={true}
        isPending={archiveMutation.isPending}
        onConfirm={handleConfirmArchive}
        onCancel={() => {
          if (!archiveMutation.isPending) setArchivingProduct(null);
        }}
      />
    </div>
  );
}
