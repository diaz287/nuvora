import Link from "next/link";
import { PlusCircle, FilePlus, UserPlus } from "lucide-react";

export function QuickActions() {
  const actions = [
    { label: "Add Customer", icon: UserPlus, href: "/crm/new", enabled: true },
    { label: "Create Invoice", icon: FilePlus, enabled: false },
    { label: "Invite Team", icon: PlusCircle, enabled: false },
  ];

  return (
    <div className="flex flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h3 className="mb-4 text-lg font-semibold text-gray-900">
        Quick Actions
      </h3>
      <div className="flex flex-col gap-3">
        {actions.map((action) =>
          action.enabled && action.href ? (
            <Link
              key={action.label}
              href={action.href}
              className="flex items-center justify-between rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50"
            >
              <div className="flex items-center gap-3">
                <action.icon size={18} className="text-gray-700" />
                <span className="text-sm font-medium text-gray-900">
                  {action.label}
                </span>
              </div>
              <span className="rounded-full bg-gray-900 px-2 py-1 text-xs font-medium text-white">
                Open
              </span>
            </Link>
          ) : (
            <button
              key={action.label}
              disabled
              className="flex items-center justify-between rounded-lg border border-gray-200 p-3 text-left transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <div className="flex items-center gap-3">
                <action.icon size={18} className="text-gray-500" />
                <span className="text-sm font-medium text-gray-700">
                  {action.label}
                </span>
              </div>
              <span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-medium text-gray-500">
                Coming Soon
              </span>
            </button>
          ),
        )}
      </div>
    </div>
  );
}
