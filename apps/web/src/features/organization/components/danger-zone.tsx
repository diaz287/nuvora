"use client";

import { AlertTriangle } from "lucide-react";

export function DangerZone({ role }: { role: string }) {
  const canDelete = role === "OWNER";

  if (!canDelete) return null;

  return (
    <div className="bg-red-50 rounded-lg border border-red-200 shadow-sm p-6">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        <div>
          <h2 className="text-lg font-medium text-red-800 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Danger Zone
          </h2>
          <p className="text-sm text-red-600 mt-1">
            Once you delete an organization, there is no going back. Please be
            certain.
          </p>
        </div>
        <button
          disabled
          className="bg-red-600 text-white px-4 py-2 text-sm rounded-md font-medium opacity-50 cursor-not-allowed flex items-center gap-2 flex-shrink-0"
        >
          Delete Organization
          <span className="bg-white/20 text-white text-[10px] px-1.5 py-0.5 rounded uppercase">
            Soon
          </span>
        </button>
      </div>
    </div>
  );
}
