import type { ReactNode } from "react";
import { InventoryNav } from "@/features/inventory/components/inventory-nav";

export default function InventoryLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Inventory</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track products, warehouse stock balances, alerts, and movement
          history.
        </p>
      </div>

      <InventoryNav />

      <div>{children}</div>
    </div>
  );
}
