"use client";

import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export function Breadcrumb() {
  const pathname = usePathname();
  const paths = pathname.split("/").filter(Boolean);

  // Capitalize first letter
  const formatText = (text: string) => {
    return text.charAt(0).toUpperCase() + text.slice(1).replace(/-/g, " ");
  };

  return (
    <nav className="hidden md:flex flex-1 items-center space-x-2 text-sm text-gray-500">
      <Link href="/dashboard" className="hover:text-gray-900 transition-colors">
        Nuvora
      </Link>

      {paths.map((path, index) => {
        const href = "/" + paths.slice(0, index + 1).join("/");
        const isLast = index === paths.length - 1;

        // Optionally hide if it's just /dashboard since we use Nuvora as root
        if (path === "dashboard" && index === 0) return null;

        return (
          <div key={path} className="flex items-center space-x-2">
            <ChevronRight className="h-4 w-4 text-gray-400" />
            {isLast ? (
              <span className="font-medium text-gray-900">
                {formatText(path)}
              </span>
            ) : (
              <Link
                href={href}
                className="hover:text-gray-900 transition-colors"
              >
                {formatText(path)}
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
