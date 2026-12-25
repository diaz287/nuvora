import { User, Activity } from "lucide-react";
import Image from "next/image";
import { EmptyState } from "@/components/ui/empty-state";
import type { DashboardData } from "../types/dashboard";

interface RecentActivityProps {
  activities: DashboardData["activities"];
}

export function RecentActivity({ activities }: RecentActivityProps) {
  return (
    <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="mb-6 text-lg font-semibold text-gray-900">
        Recent Activity
      </h3>

      {activities.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No recent activity"
          description="Your latest workspace activity will appear here."
          className="py-10"
        />
      ) : (
        <div className="flex flex-col gap-6">
          {activities.map((activity) => (
            <div key={activity.id} className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                {activity.user?.avatarUrl ? (
                  <Image
                    src={activity.user.avatarUrl}
                    alt="Avatar"
                    width={40}
                    height={40}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <User size={20} />
                )}
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium text-gray-900">
                  {activity.type.replace(/_/g, " ")}
                </p>
                <p className="text-xs text-gray-500">
                  {activity.user?.name || "System"} ·{" "}
                  {new Date(activity.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
