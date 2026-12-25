"use client";

import { UserCheck, UserMinus, UserPlus, Users } from "lucide-react";
import { KpiCardSkeleton } from "@/components/ui/skeleton";
import type { CrmOverview } from "../types/customer.types";

interface CrmOverviewProps {
  overview?: CrmOverview;
  isLoading: boolean;
}

export function CrmOverviewCards({ overview, isLoading }: CrmOverviewProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCardSkeleton />
        <KpiCardSkeleton />
        <KpiCardSkeleton />
        <KpiCardSkeleton />
      </div>
    );
  }

  const cards = [
    {
      title: "Total Customers",
      value: overview?.totalCustomers ?? 0,
      icon: Users,
      tone: "bg-gray-100 text-gray-700",
    },
    {
      title: "New Leads",
      value: overview?.newLeads ?? 0,
      icon: UserPlus,
      tone: "bg-sky-50 text-sky-600",
    },
    {
      title: "Active Customers",
      value: overview?.activeCustomers ?? 0,
      icon: UserCheck,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Inactive",
      value: overview?.inactiveCustomers ?? 0,
      icon: UserMinus,
      tone: "bg-gray-100 text-gray-500",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.title}
            className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow duration-[var(--motion-normal)] hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-500">
                {card.title}
              </span>
              <span className={`rounded-lg p-2 ${card.tone}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{card.value}</p>
          </div>
        );
      })}
    </div>
  );
}
