"use client";

import { useQuery } from "@tanstack/react-query";
import { getDashboard } from "@/features/dashboard/services/dashboard-api";
import { KpiGrid } from "@/features/dashboard/components/kpi-grid";
import { RevenueChart } from "@/features/dashboard/components/revenue-chart";
import { AiInsightCard } from "@/features/dashboard/components/ai-insight-card";
import { RecentActivity } from "@/features/dashboard/components/recent-activity";
import { QuickActions } from "@/features/dashboard/components/quick-actions";
import { DashboardSkeleton } from "@/components/ui/skeleton";
import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";
import { ApiError } from "@/components/feedback/api-error";
import { useAuth } from "@/features/auth/hooks/useAuth";

export default function DashboardPage() {
  const { data: user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (isError || !data) {
    return <ApiError error={error} onRetry={() => void refetch()} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <DashboardHeader userName={user?.name} />

      <KpiGrid overview={data.overview} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <RevenueChart data={data.revenueChart} />
          <RecentActivity activities={data.activities} />
        </div>
        <div className="flex flex-col gap-6">
          <AiInsightCard insight={data.aiInsight} />
          <QuickActions />
        </div>
      </div>
    </div>
  );
}
