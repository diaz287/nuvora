"use client";

import { useState } from "react";
import { Activity } from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useRecentMovements } from "../../hooks/use-overview";
import { formatQuantity } from "../../utils/format-quantity";
import { MovementTypeBadge } from "../inventory-badges";

export function RecentMovementsSection() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch } = useRecentMovements({
    page,
    limit: 10,
  });

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-gray-900">
          Recent Stock Movements
        </h2>
        <p className="mt-0.5 text-xs text-gray-500">
          Latest immutable inventory ledger entries across all warehouses.
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ApiError error={error} onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No stock movements yet"
          description="Stock inflows, outflows, adjustments, and transfers will appear here."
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
                      Warehouse
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Type
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Delta
                    </th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Balance After
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {items.map((mov) => {
                    const isNegative = mov.quantityDelta.startsWith("-");
                    return (
                      <tr
                        key={mov.id}
                        className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900">
                            {mov.product.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {mov.variant.name} ·{" "}
                            <span className="font-mono">{mov.variant.sku}</span>
                          </p>
                        </td>
                        <td className="px-4 py-3 text-gray-700">
                          {mov.warehouse.name}
                        </td>
                        <td className="px-4 py-3">
                          <MovementTypeBadge type={mov.type} />
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono text-xs font-semibold ${
                            isNegative ? "text-red-600" : "text-emerald-600"
                          }`}
                        >
                          {formatQuantity(mov.quantityDelta, { signed: true })}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-gray-900">
                          {formatQuantity(mov.balanceAfter)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                          {new Date(mov.createdAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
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
            {items.map((mov) => {
              const isNegative = mov.quantityDelta.startsWith("-");
              return (
                <div
                  key={mov.id}
                  className="rounded-lg border border-gray-200 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900">
                        {mov.product.name}
                      </p>
                      <p className="truncate text-xs text-gray-500">
                        {mov.variant.name} · {mov.warehouse.name}
                      </p>
                    </div>
                    <MovementTypeBadge type={mov.type} />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2 text-xs">
                    <span
                      className={`font-mono font-semibold ${
                        isNegative ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {formatQuantity(mov.quantityDelta, { signed: true })}
                    </span>
                    <span className="font-mono text-gray-700">
                      Bal: {formatQuantity(mov.balanceAfter)}
                    </span>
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
              onPageChange={setPage}
            />
          )}
        </div>
      )}
    </section>
  );
}
