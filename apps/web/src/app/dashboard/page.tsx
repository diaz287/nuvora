"use client";

import { useEffect, useState } from "react";
import type { DashboardData } from "@/features/dashboard/types/dashboard";
import { getDashboard } from "@/features/dashboard/services/dashboard-api";
import { KpiGrid } from "@/features/dashboard/components/kpi-grid";
import { RevenueChart } from "@/features/dashboard/components/revenue-chart";
import { AiInsightCard } from "@/features/dashboard/components/ai-insight-card";
import { RecentActivity } from "@/features/dashboard/components/recent-activity";
import { QuickActions } from "@/features/dashboard/components/quick-actions";
import { DashboardSkeleton } from "@/features/dashboard/components/dashboard-skeleton";

import { DashboardHeader } from "@/features/dashboard/components/dashboard-header";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const dashboardData = await getDashboard();
        setData(dashboardData);
      } catch (err: unknown) {
        setError("We couldn't load your dashboard. Please try again.");
      } finally {
        setIsLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center flex-col gap-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Something went wrong
        </h3>
        <p className="text-sm text-gray-500">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-blue-600 text-white rounded-md"
        >
          Try Again
        </button>
      </div>
    );
  }

  // Render Skeleton Loading (Gunakan komponen Skeleton UI Kit Anda di sini)
  if (isLoading || !data) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <DashboardHeader userName={undefined} />

      {/* Komponen-komponen ini akan membaca nilai 0/null dan merender Empty State secara mandiri */}
      <KpiGrid overview={data.overview} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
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
