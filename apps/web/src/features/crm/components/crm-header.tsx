import Link from "next/link";
import { UserPlus } from "lucide-react";

export function CrmHeader() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">CRM</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your customers, track relationships, and monitor leads.
        </p>
      </div>

      <Link
        href="/crm/new"
        className="inline-flex w-fit items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors duration-[var(--motion-fast)] hover:bg-gray-800"
      >
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        Add Customer
      </Link>
    </div>
  );
}
