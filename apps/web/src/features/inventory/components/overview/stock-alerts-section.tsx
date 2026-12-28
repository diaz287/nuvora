"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Search, X } from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useStockAlerts } from "../../hooks/use-overview";
import { useWarehouses } from "../../hooks/use-warehouses";
import type {
  StockAlertStatus,
  StockAlertsQueryParams,
} from "../../types/inventory.types";
import { formatQuantity } from "../../utils/format-quantity";
import { StockStatusBadge } from "../inventory-badges";

const DEFAULT_ALERTS_PARAMS: StockAlertsQueryParams = {
  page: 1,
  limit: 10,
};

export function StockAlertsSection() {
  const [searchInput, setSearchInput] = useState("");
  const [params, setParams] = useState<StockAlertsQueryParams>(
    DEFAULT_ALERTS_PARAMS,
  );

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

  const alertsQuery = useStockAlerts(params);
  const warehousesQuery = useWarehouses({ status: "ACTIVE", limit: 100 });

  const warehouses = warehousesQuery.data?.items ?? [];
  const items = alertsQuery.data?.items ?? [];
  const pagination = alertsQuery.data?.pagination;
  const hasWarehouseFilter = Boolean(params.warehouseId);
  const isFiltered = Boolean(
    searchInput.trim() || params.status || params.warehouseId,
  );

  const handleReset = () => {
    setSearchInput("");
    setParams(DEFAULT_ALERTS_PARAMS);
  };

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Stock Alerts
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Low stock and out-of-stock status is calculated using total stock
            across all active warehouses against the organization-level minimum
            stock threshold.
          </p>
        </div>
        {isFiltered && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex w-fit items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search product, variant, or SKU..."
            aria-label="Search stock alerts"
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
        </div>

        <select
          value={params.status ?? ""}
          onChange={(e) =>
            setParams((prev) => ({
              ...prev,
              status: (e.target.value as StockAlertStatus | "") || undefined,
              page: 1,
            }))
          }
          aria-label="Filter alerts by status"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:col-span-3"
        >
          <option value="">All Alerts</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
          <option value="LOW_STOCK">Low Stock</option>
        </select>

        <select
          value={params.warehouseId ?? ""}
          onChange={(e) =>
            setParams((prev) => ({
              ...prev,
              warehouseId: e.target.value || undefined,
              page: 1,
            }))
          }
          aria-label="Filter alerts by warehouse"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:col-span-4"
        >
          <option value="">All Active Warehouses</option>
          {warehouses.map((wh) => (
            <option key={wh.id} value={wh.id}>
              {wh.name}
              {wh.code ? ` (${wh.code})` : ""}
            </option>
          ))}
        </select>
      </div>

      {/* Content */}
      {alertsQuery.isLoading ? (
        <TableSkeleton rows={4} />
      ) : alertsQuery.isError ? (
        <ApiError
          error={alertsQuery.error}
          onRetry={() => void alertsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title={
            isFiltered ? "No matching stock alerts" : "All stock levels healthy"
          }
          description={
            isFiltered
              ? "Try adjusting your search query or alert filters."
              : "No active product variants are currently low on stock or out of stock."
          }
          action={
            isFiltered
              ? { label: "Clear Filters", onClick: handleReset }
              : undefined
          }
          className="py-8"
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
                      Product / Variant
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                      SKU
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Org Total
                    </th>
                    {hasWarehouseFilter && (
                      <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                        In Warehouse
                      </th>
                    )}
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Min Stock
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {items.map((item) => (
                    <tr
                      key={item.variantId}
                      className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">
                          {item.productName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {item.variantName} · {item.baseUnit}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-600">
                        {item.sku}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium text-gray-900">
                        {formatQuantity(item.totalOnHand)}
                      </td>
                      {hasWarehouseFilter && (
                        <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">
                          {formatQuantity(item.warehouseOnHand)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-600">
                        {formatQuantity(item.minStock)}
                      </td>
                      <td className="px-4 py-3">
                        <StockStatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {items.map((item) => (
              <div
                key={item.variantId}
                className="rounded-lg border border-gray-200 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {item.productName}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {item.variantName} ·{" "}
                      <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>
                  <StockStatusBadge status={item.status} />
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-gray-100 pt-2 text-xs">
                  <div>
                    <span className="text-gray-500">Org Total: </span>
                    <span className="font-mono font-medium text-gray-900">
                      {formatQuantity(item.totalOnHand)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-500">Min: </span>
                    <span className="font-mono text-gray-700">
                      {formatQuantity(item.minStock)}
                    </span>
                  </div>
                  {hasWarehouseFilter && (
                    <div className="col-span-2">
                      <span className="text-gray-500">In Warehouse: </span>
                      <span className="font-mono text-gray-700">
                        {formatQuantity(item.warehouseOnHand)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPageChange={(page) => setParams((prev) => ({ ...prev, page }))}
            />
          )}
        </div>
      )}
    </section>
  );
}
