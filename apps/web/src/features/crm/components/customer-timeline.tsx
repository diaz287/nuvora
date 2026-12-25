import {
  Activity,
  ArrowRightLeft,
  Calendar,
  Mail,
  Pencil,
  Phone,
  StickyNote,
  UserPlus,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  CustomerActivity,
  CustomerActivityType,
} from "../types/customer.types";

const ACTIVITY_ICONS: Record<
  CustomerActivityType,
  React.ComponentType<{ className?: string }>
> = {
  CREATED: UserPlus,
  UPDATED: Pencil,
  STATUS_CHANGED: ArrowRightLeft,
  NOTE_ADDED: StickyNote,
  EMAIL: Mail,
  CALL: Phone,
  MEETING: Calendar,
  OTHER: Activity,
};

export function CustomerTimeline({
  activities,
}: {
  activities: CustomerActivity[];
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-base font-semibold text-gray-900">
        Activity Timeline
      </h2>

      {activities.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity yet"
          description="Changes and interactions for this customer will appear here."
          className="py-8"
        />
      ) : (
        <ol className="relative space-y-5 border-l border-gray-200 pl-6">
          {activities.map((activity) => {
            const Icon = ACTIVITY_ICONS[activity.type] ?? Activity;
            return (
              <li key={activity.id} className="relative">
                <span className="absolute -left-[33px] flex h-6 w-6 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-gray-900">
                    {activity.title}
                  </p>
                  {activity.description && (
                    <p className="text-xs text-gray-600">
                      {activity.description}
                    </p>
                  )}
                  <p className="text-xs text-gray-400">
                    {activity.user?.name || "System"} ·{" "}
                    {new Date(activity.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
