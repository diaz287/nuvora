import { ReactNode } from "react";

interface KpiCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  isEmpty?: boolean;
  emptyLabel?: string;
}

export function KpiCard({
  title,
  value,
  icon,
  isEmpty,
  emptyLabel = "No data yet",
}: KpiCardProps) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition-shadow duration-[var(--motion-normal)] hover:shadow-md">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-gray-500">{title}</h3>
        <div className="rounded-md bg-blue-50 p-2 text-blue-600">{icon}</div>
      </div>
      <div>
        {isEmpty ? (
          <p className="text-sm font-medium text-muted-foreground">
            {emptyLabel}
          </p>
        ) : (
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        )}
      </div>
    </div>
  );
}
