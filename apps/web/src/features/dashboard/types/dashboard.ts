export interface DashboardKpi {
  value: number;
  currency?: string;
  growth?: number;
}

export interface DashboardActivity {
  id: string;
  type: string;
  entityType?: string | null;
  entityId?: string | null;
  createdAt: string;
  user?: {
    name: string;
    avatarUrl?: string | null;
  } | null;
}

export interface DashboardAiInsight {
  status: "available" | "unavailable";
  message: string;
}

export interface RevenueChartItem {
  date: string;
  revenue: number;
}

export interface DashboardData {
  overview: {
    revenue: DashboardKpi;
    customers: DashboardKpi;
    invoices: DashboardKpi;
    outstanding: DashboardKpi;
  };
  revenueChart: RevenueChartItem[];
  activities: DashboardActivity[];
  aiInsight: DashboardAiInsight | null;
}
