import { BarChart3 } from "lucide-react";
import type { RevenueChartItem } from "../types/dashboard";

interface RevenueChartProps {
  data: RevenueChartItem[];
}

export function RevenueChart({ data }: RevenueChartProps) {
  // Sprint 1: Always force empty state as per Definition of Done
  return (
    <div className="flex h-96 flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-semibold text-gray-900">
        Revenue Overview
      </h3>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="mb-4 rounded-full bg-blue-50 p-4 text-blue-500">
          <BarChart3 size={40} />
        </div>
        <h4 className="text-base font-semibold text-gray-900">
          No revenue data yet
        </h4>
        <p className="mt-1 max-w-sm text-sm text-gray-500">
          Start adding invoices to see your revenue trend.
        </p>
      </div>
    </div>
  );
}
