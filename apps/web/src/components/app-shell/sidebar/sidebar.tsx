"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { navigation, isNavItemActive } from "@/config/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { OrganizationSwitcher } from "./organization-switcher";

function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-white border-r border-gray-200 hidden md:flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-gray-200">
        <span className="text-xl font-bold text-gray-900">◈ NUVORA</span>
      </div>

      <div className="px-4 py-4 border-b border-gray-200">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 block">
          Workspace
        </span>
        <OrganizationSwitcher />
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
        {navigation.map((group) => (
          <div key={group.label}>
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 block">
              {group.label}
            </span>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = isNavItemActive(pathname, item.href);
                const Icon = item.icon;

                if ("comingSoon" in item && item.comingSoon) {
                  return (
                    <div
                      key={item.label}
                      className="flex items-center px-3 py-2 text-sm font-medium rounded-md text-gray-400 cursor-not-allowed"
                    >
                      <Icon className="mr-3 flex-shrink-0 h-5 w-5 opacity-50" />
                      <span className="flex-1">{item.label}</span>
                      <span className="text-[10px] uppercase bg-gray-100 px-1.5 py-0.5 rounded text-gray-500 font-semibold">
                        Soon
                      </span>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={cn(
                      "flex items-center px-3 py-2 text-sm font-medium rounded-md",
                      isActive
                        ? "bg-gray-100 text-gray-900"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
                    )}
                  >
                    <Icon
                      className={cn(
                        "mr-3 flex-shrink-0 h-5 w-5",
                        isActive ? "text-gray-900" : "text-gray-400",
                      )}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-200">
        <UserMenu />
      </div>
    </aside>
  );
}

function UserMenu() {
  const { data: user } = useAuth();
  const initials = user?.name ? user.name.substring(0, 2).toUpperCase() : "US";

  return (
    <Link
      href="/profile"
      className="flex items-center p-2 rounded-md hover:bg-gray-50 transition-colors"
    >
      <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden mr-3">
        {user?.avatarUrl ? (
          <Image
            src={user.avatarUrl}
            alt={user.name}
            width={32}
            height={32}
            unoptimized
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="text-xs font-medium text-gray-600">{initials}</span>
        )}
      </div>
      <div className="flex flex-col overflow-hidden">
        <span className="text-sm font-medium text-gray-900 truncate">
          {user?.name || "Loading..."}
        </span>
        <span className="text-xs text-gray-500 truncate">
          {user?.email || ""}
        </span>
      </div>
    </Link>
  );
}
