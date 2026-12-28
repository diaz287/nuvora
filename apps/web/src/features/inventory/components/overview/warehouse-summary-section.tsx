"use client";

import { Info, Warehouse } from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useWarehouseSummary } from "../../hooks/use-overview";
import { formatQuantity } from "../../utils/format-quantity";

export function WarehouseSummarySection() {
  const { data, isLoading, isError, error, refetch } = useWarehouseSummary();
  const items = data?.items ?? [];

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-base font-semibold text-gray-900">
          Warehouse Summary
        </h2>
        <p className="mt-0.5 text-xs text-gray-500">
          Active warehouse stock balances across active product variants.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {data?.thresholdNote ??
            "Minimum stock threshold applies at the organization level across all active warehouses, not per warehouse."}
        </span>
      </div>

      {isLoading ? (
        <TableSkeleton rows={3} />
      ) : isError ? (
        <ApiError error={error} onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Warehouse}
          title="No active warehouses"
          description="Create an active warehouse to start tracking stock balances."
          className="py-8"
        />
      ) : (
        <div className="space-y-3">
          {items.map((wh) => (
            <div
              key={wh.warehouseId}
              className="rounded-lg border border-gray-200 p-3.5 transition-colors hover:bg-gray-50"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-900">
                    {wh.warehouseName}
                  </p>
                  {wh.warehouseCode && (
                    <p className="font-mono text-xs text-gray-500">
                      {wh.warehouseCode}
                    </p>
                  )}
                </div>
                <p className="shrink-0 font-mono text-sm font-semibold text-gray-900">
                  {formatQuantity(wh.totalOnHand)}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                <span>
                  With stock:{" "}
                  <strong className="font-medium text-gray-700">
                    {wh.variantCountWithStock}
                  </strong>
                </span>
                <span>
                  Tracked:{" "}
                  <strong className="font-medium text-gray-700">
                    {wh.trackedVariantCount}
                  </strong>
                </span>
                <span>
                  Zero balance:{" "}
                  <strong className="font-medium text-gray-700">
                    {wh.zeroBalanceVariantCount}
                  </strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
