"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Archive,
  FolderTree,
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
import {
  useArchiveCategory,
  useCategories,
} from "../../hooks/use-categories";
import type {
  Category,
  CategoryQueryParams,
} from "../../types/inventory.types";
import { CategoryStatusBadge } from "../inventory-badges";
import { CategoryFormModal } from "./category-form-modal";

const DEFAULT_PARAMS: CategoryQueryParams = {
  page: 1,
  limit: 20,
  sort: "name",
  order: "asc",
  includeArchived: false,
};

type SortOption = "name-asc" | "name-desc" | "createdAt-desc" | "createdAt-asc";

function parseSortOption(value: SortOption): {
  sort: CategoryQueryParams["sort"];
  order: CategoryQueryParams["order"];
} {
  switch (value) {
    case "name-desc":
      return { sort: "name", order: "desc" };
    case "createdAt-desc":
      return { sort: "createdAt", order: "desc" };
    case "createdAt-asc":
      return { sort: "createdAt", order: "asc" };
    default:
      return { sort: "name", order: "asc" };
  }
}

export function CategoriesPageContent() {
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("name-asc");
  const [params, setParams] = useState<CategoryQueryParams>(DEFAULT_PARAMS);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [archivingCategory, setArchivingCategory] = useState<Category | null>(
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

  const categoriesQuery = useCategories(params);
  const archiveMutation = useArchiveCategory();

  const items = categoriesQuery.data?.items ?? [];
  const pagination = categoriesQuery.data?.pagination;
  const isFiltered = Boolean(
    searchInput.trim() || params.includeArchived || sortOption !== "name-asc",
  );

  const handleOpenCreate = () => {
    setActionError(null);
    setEditingCategory(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (category: Category) => {
    setActionError(null);
    setEditingCategory(category);
    setFormOpen(true);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setSortOption("name-asc");
    setParams(DEFAULT_PARAMS);
  };

  const handleSortChange = (value: SortOption) => {
    setSortOption(value);
    const next = parseSortOption(value);
    setParams((prev) => ({ ...prev, ...next, page: 1 }));
  };

  const handleConfirmArchive = async () => {
    if (!archivingCategory) return;
    setActionError(null);

    try {
      await archiveMutation.mutateAsync(archivingCategory.id);
      toast({
        variant: "success",
        title: "Category archived",
        description: `"${archivingCategory.name}" has been archived and is no longer selectable for new products.`,
      });
      setArchivingCategory(null);
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to archive category. Please try again.";
      setActionError(message);
      setArchivingCategory(null);
      toast({
        variant: "error",
        title: "Archive failed",
        description: message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Categories</h2>
          <p className="text-sm text-gray-500">
            Organize products into categories. Archived categories are retained
            for historical records.
          </p>
        </div>
        <LoadingButton onClick={handleOpenCreate} className="w-fit">
          <span className="inline-flex items-center gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Category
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
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-6">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                type="search"
                maxLength={100}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search category name or description..."
                aria-label="Search categories"
                className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
            </div>

            <select
              value={sortOption}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              aria-label="Sort categories"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:col-span-3"
            >
              <option value="name-asc">Name (A–Z)</option>
              <option value="name-desc">Name (Z–A)</option>
              <option value="createdAt-desc">Newest first</option>
              <option value="createdAt-asc">Oldest first</option>
            </select>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 sm:col-span-3">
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
              <span className="truncate">Include archived</span>
            </label>
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex w-fit items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>

        {/* Content */}
        {categoriesQuery.isLoading ? (
          <TableSkeleton rows={5} />
        ) : categoriesQuery.isError ? (
          <ApiError
            error={categoriesQuery.error}
            onRetry={() => void categoriesQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={FolderTree}
            title={
              searchInput.trim() || params.includeArchived
                ? "No matching categories"
                : "No categories yet"
            }
            description={
              searchInput.trim() || params.includeArchived
                ? "Try adjusting your search query or archive filter."
                : "Create your first category to keep products organized."
            }
            action={
              searchInput.trim() || params.includeArchived
                ? { label: "Clear Filters", onClick: handleResetFilters }
                : { label: "New Category", onClick: handleOpenCreate }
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
                        Name
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Description
                      </th>
                      <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Products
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
                    {items.map((category) => {
                      const isArchived = Boolean(category.deletedAt);
                      return (
                        <tr
                          key={category.id}
                          className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                        >
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {category.name}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-gray-500">
                            {category.description ?? "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-gray-700">
                            {category._count?.products ?? 0}
                          </td>
                          <td className="px-4 py-3">
                            <CategoryStatusBadge archived={isArchived} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isArchived ? (
                              <span className="text-xs text-gray-400">
                                Read-only
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(category)}
                                  aria-label={`Edit ${category.name}`}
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
                                    setArchivingCategory(category);
                                  }}
                                  aria-label={`Archive ${category.name}`}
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
              {items.map((category) => {
                const isArchived = Boolean(category.deletedAt);
                return (
                  <div
                    key={category.id}
                    className="rounded-lg border border-gray-200 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">
                          {category.name}
                        </p>
                        {category.description && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
                            {category.description}
                          </p>
                        )}
                      </div>
                      <CategoryStatusBadge archived={isArchived} />
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs">
                      <span className="text-gray-500">
                        Products:{" "}
                        <span className="font-mono font-medium text-gray-900">
                          {category._count?.products ?? 0}
                        </span>
                      </span>
                      {!isArchived && (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(category)}
                            className="font-medium text-gray-700 hover:text-gray-900"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setArchivingCategory(category);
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

      <CategoryFormModal
        open={formOpen}
        category={editingCategory}
        onClose={() => setFormOpen(false)}
        onSuccess={(message) => {
          toast({
            variant: "success",
            title: editingCategory ? "Category updated" : "Category created",
            description: message,
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(archivingCategory)}
        title={`Archive "${archivingCategory?.name ?? ""}"?`}
        description="This category will be archived (not permanently deleted). Existing products retain their historical reference, and archived categories cannot be selected for new products."
        confirmLabel="Archive Category"
        cancelLabel="Cancel"
        destructive={true}
        isPending={archiveMutation.isPending}
        onConfirm={handleConfirmArchive}
        onCancel={() => {
          if (!archiveMutation.isPending) setArchivingCategory(null);
        }}
      />
    </div>
  );
}
