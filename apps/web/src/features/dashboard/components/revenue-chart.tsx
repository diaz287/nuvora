import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import type { RevenueChartItem } from "../types/dashboard";

interface RevenueChartProps {
  data: RevenueChartItem[];
}

export function RevenueChart({ data }: RevenueChartProps) {
  void data;

  // Sprint 1: Render reusable EmptyState until invoicing data exists
  return (
    <div className="flex h-96 flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-semibold text-gray-900">
        Revenue Overview
      </h3>
      <EmptyState
        icon={BarChart3}
        title="No revenue data yet"
        description="Start adding invoices to see your revenue trend."
        className="flex-1"
      />
    </div>
  );
}
