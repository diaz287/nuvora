"use client";

import {
  AlertTriangle,
  Boxes,
  Layers,
  Package,
  Warehouse,
  XCircle,
} from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { KpiCardSkeleton } from "@/components/ui/skeleton";
import type { InventoryOverview } from "../../types/inventory.types";
import { formatQuantity } from "../../utils/format-quantity";

interface InventoryKpiGridProps {
  overview?: InventoryOverview;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

export function InventoryKpiGrid({
  overview,
  isLoading,
  isError,
  error,
  onRetry,
}: InventoryKpiGridProps) {
  if (isLoading) {
    return (
      <div
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        aria-busy="true"
      >
        {Array.from({ length: 6 }).map((_, idx) => (
          <KpiCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  if (isError || !overview) {
    return <ApiError error={error} onRetry={onRetry} />;
  }

  const cards = [
    {
      label: "Active Products",
      value: String(overview.totalProducts),
      icon: Package,
      tone: "bg-gray-100 text-gray-700",
    },
    {
      label: "Active Variants",
      value: String(overview.totalVariants),
      icon: Layers,
      tone: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Total Stock",
      value: formatQuantity(overview.totalStock),
      icon: Boxes,
      tone: "bg-emerald-50 text-emerald-600",
      mono: true,
    },
    {
      label: "Active Warehouses",
      value: String(overview.totalWarehouses),
      icon: Warehouse,
      tone: "bg-sky-50 text-sky-600",
    },
    {
      label: "Low Stock",
      value: String(overview.lowStockCount),
      icon: AlertTriangle,
      tone: "bg-amber-50 text-amber-600",
      emphasis: overview.lowStockCount > 0 ? "text-amber-700" : "text-gray-900",
    },
    {
      label: "Out of Stock",
      value: String(overview.outOfStockCount),
      icon: XCircle,
      tone: "bg-red-50 text-red-600",
      emphasis: overview.outOfStockCount > 0 ? "text-red-700" : "text-gray-900",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-shadow duration-[var(--motion-normal)] hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-500">
                {card.label}
              </span>
              <span className={`rounded-lg p-1.5 ${card.tone}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p
              className={`text-xl font-bold tracking-tight ${card.emphasis ?? "text-gray-900"} ${
                card.mono ? "font-mono" : ""
              }`}
            >
              {card.value}
            </p>
          </div>
        );
      })}
    </div>
  );
}
