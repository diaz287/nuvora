"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Plus,
  PowerOff,
  Search,
  Warehouse as WarehouseIcon,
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
  useActivateWarehouse,
  useDeactivateWarehouse,
  useWarehouses,
} from "../../hooks/use-warehouses";
import type {
  Warehouse,
  WarehouseQueryParams,
  WarehouseStatus,
} from "../../types/inventory.types";
import { WarehouseStatusBadge } from "../inventory-badges";
import { WarehouseFormModal } from "./warehouse-form-modal";

const DEFAULT_PARAMS: WarehouseQueryParams = {
  page: 1,
  limit: 20,
  sort: "name",
  order: "asc",
  includeArchived: false,
};

type SortOption = "name-asc" | "name-desc" | "code-asc" | "createdAt-desc";

function parseSortOption(value: SortOption): {
  sort: WarehouseQueryParams["sort"];
  order: WarehouseQueryParams["order"];
} {
  switch (value) {
    case "name-desc":
      return { sort: "name", order: "desc" };
    case "code-asc":
      return { sort: "code", order: "asc" };
    case "createdAt-desc":
      return { sort: "createdAt", order: "desc" };
    default:
      return { sort: "name", order: "asc" };
  }
}

export function WarehousesPageContent() {
  const { toast } = useToast();
  const [searchInput, setSearchInput] = useState("");
  const [sortOption, setSortOption] = useState<SortOption>("name-asc");
  const [params, setParams] = useState<WarehouseQueryParams>(DEFAULT_PARAMS);

  const [formOpen, setFormOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(
    null,
  );
  const [deactivatingWarehouse, setDeactivatingWarehouse] =
    useState<Warehouse | null>(null);
  const [activatingWarehouse, setActivatingWarehouse] =
    useState<Warehouse | null>(null);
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

  const warehousesQuery = useWarehouses(params);
  const deactivateMutation = useDeactivateWarehouse();
  const activateMutation = useActivateWarehouse();

  const items = warehousesQuery.data?.items ?? [];
  const pagination = warehousesQuery.data?.pagination;
  const isFiltered = Boolean(
    searchInput.trim() ||
      params.status ||
      params.includeArchived ||
      sortOption !== "name-asc",
  );

  const handleOpenCreate = () => {
    setActionError(null);
    setEditingWarehouse(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (warehouse: Warehouse) => {
    setActionError(null);
    setEditingWarehouse(warehouse);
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

  const handleConfirmDeactivate = async () => {
    if (!deactivatingWarehouse) return;
    setActionError(null);

    try {
      await deactivateMutation.mutateAsync(deactivatingWarehouse.id);
      toast({
        variant: "success",
        title: "Warehouse deactivated",
        description: `"${deactivatingWarehouse.name}" has been deactivated. Stock history is preserved.`,
      });
      setDeactivatingWarehouse(null);
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to deactivate warehouse. Please try again.";
      setActionError(message);
      setDeactivatingWarehouse(null);
      toast({
        variant: "error",
        title: "Deactivation rejected",
        description: message,
      });
    }
  };

  const handleConfirmActivate = async () => {
    if (!activatingWarehouse) return;
    setActionError(null);

    try {
      await activateMutation.mutateAsync(activatingWarehouse.id);
      toast({
        variant: "success",
        title: "Warehouse activated",
        description: `"${activatingWarehouse.name}" is now active and included in inventory totals.`,
      });
      setActivatingWarehouse(null);
    } catch (err: unknown) {
      const message = isApiClientError(err)
        ? err.message
        : "Unable to activate warehouse. Please try again.";
      setActionError(message);
      setActivatingWarehouse(null);
      toast({
        variant: "error",
        title: "Activation failed",
        description: message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Warehouses</h2>
          <p className="text-sm text-gray-500">
            Manage storage locations. Deactivating a warehouse is validated by
            the server and rejected if positive stock remains.
          </p>
        </div>
        <LoadingButton onClick={handleOpenCreate} className="w-fit">
          <span className="inline-flex items-center gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Warehouse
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
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                type="search"
                maxLength={120}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, code, or address..."
                aria-label="Search warehouses"
                className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
            </div>

            <select
              value={params.status ?? ""}
              onChange={(e) =>
                setParams((prev) => ({
                  ...prev,
                  status: (e.target.value as WarehouseStatus | "") || undefined,
                  page: 1,
                }))
              }
              aria-label="Filter warehouses by status"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:col-span-2"
            >
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>

            <select
              value={sortOption}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              aria-label="Sort warehouses"
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:col-span-2"
            >
              <option value="name-asc">Name (A–Z)</option>
              <option value="name-desc">Name (Z–A)</option>
              <option value="code-asc">Code (A–Z)</option>
              <option value="createdAt-desc">Newest first</option>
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
        {warehousesQuery.isLoading ? (
          <TableSkeleton rows={5} />
        ) : warehousesQuery.isError ? (
          <ApiError
            error={warehousesQuery.error}
            onRetry={() => void warehousesQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={WarehouseIcon}
            title={
              searchInput.trim() || params.status || params.includeArchived
                ? "No matching warehouses"
                : "No warehouses yet"
            }
            description={
              searchInput.trim() || params.status || params.includeArchived
                ? "Try adjusting your search query or status filter."
                : "Create your first warehouse to begin tracking stock balances."
            }
            action={
              searchInput.trim() || params.status || params.includeArchived
                ? { label: "Clear Filters", onClick: handleResetFilters }
                : { label: "New Warehouse", onClick: handleOpenCreate }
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
                        Warehouse Name
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Code
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Address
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
                    {items.map((warehouse) => {
                      const isArchived = Boolean(warehouse.deletedAt);
                      const isActive = warehouse.status === "ACTIVE";
                      return (
                        <tr
                          key={warehouse.id}
                          className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                        >
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {warehouse.name}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">
                            {warehouse.code ?? "—"}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-gray-500">
                            {warehouse.address ?? "—"}
                          </td>
                          <td className="px-4 py-3">
                            <WarehouseStatusBadge
                              status={warehouse.status}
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
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(warehouse)}
                                  aria-label={`Edit ${warehouse.name}`}
                                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Edit
                                </button>
                                {isActive ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActionError(null);
                                      setDeactivatingWarehouse(warehouse);
                                    }}
                                    aria-label={`Deactivate ${warehouse.name}`}
                                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                                  >
                                    <PowerOff
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    Deactivate
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActionError(null);
                                      setActivatingWarehouse(warehouse);
                                    }}
                                    aria-label={`Activate ${warehouse.name}`}
                                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-50"
                                  >
                                    <CheckCircle2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    Activate
                                  </button>
                                )}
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
              {items.map((warehouse) => {
                const isArchived = Boolean(warehouse.deletedAt);
                const isActive = warehouse.status === "ACTIVE";
                return (
                  <div
                    key={warehouse.id}
                    className="rounded-lg border border-gray-200 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">
                          {warehouse.name}
                        </p>
                        {warehouse.code && (
                          <p className="font-mono text-xs text-gray-500">
                            {warehouse.code}
                          </p>
                        )}
                      </div>
                      <WarehouseStatusBadge
                        status={warehouse.status}
                        archived={isArchived}
                      />
                    </div>
                    {warehouse.address && (
                      <p className="mt-1.5 truncate text-xs text-gray-500">
                        {warehouse.address}
                      </p>
                    )}
                    {!isArchived && (
                      <div className="mt-3 flex items-center justify-end gap-3 border-t border-gray-100 pt-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(warehouse)}
                          className="font-medium text-gray-700 hover:text-gray-900"
                        >
                          Edit
                        </button>
                        {isActive ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setDeactivatingWarehouse(warehouse);
                            }}
                            className="font-medium text-red-600 hover:text-red-700"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setActivatingWarehouse(warehouse);
                            }}
                            className="font-medium text-emerald-700 hover:text-emerald-800"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    )}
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

      <WarehouseFormModal
        open={formOpen}
        warehouse={editingWarehouse}
        onClose={() => setFormOpen(false)}
        onSuccess={(message) => {
          toast({
            variant: "success",
            title: editingWarehouse ? "Warehouse updated" : "Warehouse created",
            description: message,
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(deactivatingWarehouse)}
        title={`Deactivate "${deactivatingWarehouse?.name ?? ""}"?`}
        description="Historical stock movements will be preserved. The server will reject this action if the warehouse still holds positive stock—transfer or adjust remaining stock first."
        confirmLabel="Deactivate Warehouse"
        cancelLabel="Cancel"
        destructive={true}
        isPending={deactivateMutation.isPending}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => {
          if (!deactivateMutation.isPending) setDeactivatingWarehouse(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(activatingWarehouse)}
        title={`Activate "${activatingWarehouse?.name ?? ""}"?`}
        description="This warehouse will become active and included in inventory stock totals and warehouse summaries."
        confirmLabel="Activate Warehouse"
        cancelLabel="Cancel"
        isPending={activateMutation.isPending}
        onConfirm={handleConfirmActivate}
        onCancel={() => {
          if (!activateMutation.isPending) setActivatingWarehouse(null);
        }}
      />
    </div>
  );
}
