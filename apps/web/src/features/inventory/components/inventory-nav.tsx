"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface InventoryNavItem {
  label: string;
  href: string;
  exact?: boolean;
  comingSoon?: boolean;
}

const INVENTORY_NAV_ITEMS: InventoryNavItem[] = [
  { label: "Overview", href: "/inventory", exact: true },
  { label: "Products", href: "/inventory/products", comingSoon: true },
  { label: "Categories", href: "/inventory/categories", comingSoon: true },
  { label: "Warehouses", href: "/inventory/warehouses", comingSoon: true },
  { label: "Stock", href: "/inventory/stock", comingSoon: true },
  { label: "Transfers", href: "/inventory/transfers", comingSoon: true },
  { label: "Movements", href: "/inventory/movements", comingSoon: true },
  {
    label: "Reconciliation",
    href: "/inventory/reconciliation",
    comingSoon: true,
  },
];

export function InventoryNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Inventory sections"
      className="flex items-center gap-1 overflow-x-auto border-b border-gray-200 pb-px"
    >
      {INVENTORY_NAV_ITEMS.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        if (item.comingSoon) {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              className="inline-flex shrink-0 cursor-not-allowed items-center gap-1.5 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-gray-400"
            >
              <span>{item.label}</span>
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-gray-500">
                Soon
              </span>
            </span>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors duration-[var(--motion-fast)] ${
              isActive
                ? "border-gray-900 text-gray-900"
                : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-900"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
