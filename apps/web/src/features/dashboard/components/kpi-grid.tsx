import { DollarSign, Users, FileText, AlertCircle } from "lucide-react";
import { KpiCard } from "./kpi-card";
import type { DashboardData } from "../types/dashboard";

interface KpiGridProps {
  overview: DashboardData["overview"];
}

export function KpiGrid({ overview }: KpiGridProps) {
  const formatCurrency = (val: number) => `Rp ${val.toLocaleString("id-ID")}`;

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        title="Revenue"
        value={formatCurrency(overview.revenue.value)}
        icon={<DollarSign size={20} />}
        isEmpty={overview.revenue.value === 0}
        emptyLabel="No revenue data yet"
      />
      <KpiCard
        title="Customers"
        value={overview.customers.value}
        icon={<Users size={20} />}
        isEmpty={overview.customers.value === 0}
        emptyLabel="No customers yet"
      />
      <KpiCard
        title="Invoices"
        value={overview.invoices.value}
        icon={<FileText size={20} />}
        isEmpty={overview.invoices.value === 0}
        emptyLabel="No invoices yet"
      />
      <KpiCard
        title="Outstanding"
        value={formatCurrency(overview.outstanding.value)}
        icon={<AlertCircle size={20} />}
        isEmpty={overview.outstanding.value === 0}
        emptyLabel="No outstanding invoices yet"
      />
    </div>
  );
}
