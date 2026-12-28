"use client";

import { useInventoryOverview } from "@/features/inventory/hooks/use-overview";
import { InventoryKpiGrid } from "@/features/inventory/components/overview/inventory-kpi-grid";
import { StockAlertsSection } from "@/features/inventory/components/overview/stock-alerts-section";
import { WarehouseSummarySection } from "@/features/inventory/components/overview/warehouse-summary-section";
import { RecentMovementsSection } from "@/features/inventory/components/overview/recent-movements-section";

export default function InventoryOverviewPage() {
  const overviewQuery = useInventoryOverview();

  return (
    <div className="space-y-6">
      <InventoryKpiGrid
        overview={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
        isError={overviewQuery.isError}
        error={overviewQuery.error}
        onRetry={() => void overviewQuery.refetch()}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <StockAlertsSection />
          <RecentMovementsSection />
        </div>
        <div className="space-y-6">
          <WarehouseSummarySection />
        </div>
      </div>
    </div>
  );
}
