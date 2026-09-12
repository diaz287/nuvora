export interface DashboardActivity {
  id: string;
  type: string;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
  } | null;
}

export interface DashboardResponse {
  overview: {
    revenue: { value: number; currency: string; growth: number };
    customers: { value: number; growth: number };
    invoices: { value: number; growth: number };
    outstanding: { value: number; currency: string };
  };
  revenueChart: any[]; // Nanti kita perketat saat modul Invoice selesai
  activities: DashboardActivity[];
  aiInsight: {
    status: 'available' | 'unavailable';
    message: string;
  } | null;
}
