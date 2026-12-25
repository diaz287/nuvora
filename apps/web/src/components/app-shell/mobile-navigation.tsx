"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigation, isNavItemActive } from "@/config/navigation";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export function MobileNavigation() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="md:hidden">
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 -ml-2 mr-2 text-gray-500 hover:text-gray-700"
      >
        <Menu className="h-6 w-6" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setIsOpen(false)}
          />

          <div className="relative flex w-full max-w-xs flex-1 flex-col bg-white pt-5 pb-4">
            <div className="absolute top-0 right-0 -mr-12 pt-2">
              <button
                className="ml-1 flex h-10 w-10 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                onClick={() => setIsOpen(false)}
              >
                <X className="h-6 w-6 text-white" />
              </button>
            </div>

            <div className="flex flex-shrink-0 items-center px-4 mb-5">
              <span className="text-xl font-bold text-gray-900">◈ NUVORA</span>
            </div>

            <div className="mt-5 h-0 flex-1 overflow-y-auto">
              <nav className="px-2 space-y-6">
                {navigation.map((group) => (
                  <div key={group.label}>
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 block px-2">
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
                              className="group flex items-center px-2 py-2 text-base font-medium rounded-md text-gray-400 cursor-not-allowed"
                            >
                              <Icon className="mr-4 flex-shrink-0 h-6 w-6 opacity-50" />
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
                            onClick={() => setIsOpen(false)}
                            className={cn(
                              "group flex items-center px-2 py-2 text-base font-medium rounded-md",
                              isActive
                                ? "bg-gray-100 text-gray-900"
                                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900",
                            )}
                          >
                            <Icon
                              className={cn(
                                "mr-4 flex-shrink-0 h-6 w-6",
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
