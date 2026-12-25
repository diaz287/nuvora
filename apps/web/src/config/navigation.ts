import {
  LayoutDashboard,
  Users,
  Receipt,
  Package,
  Wallet,
  Sparkles,
  User,
  Settings,
  HelpCircle,
} from "lucide-react";

export const navigation = [
  {
    label: "MAIN",
    items: [
      {
        label: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "BUSINESS",
    items: [
      {
        label: "CRM",
        href: "/crm",
        icon: Users,
      },
      {
        label: "Invoices",
        href: "/invoices",
        icon: Receipt,
        comingSoon: true,
      },
      {
        label: "Inventory",
        href: "/inventory",
        icon: Package,
        comingSoon: true,
      },
      {
        label: "Finance",
        href: "/finance",
        icon: Wallet,
        comingSoon: true,
      },
    ],
  },
  {
    label: "INTELLIGENCE",
    items: [
      {
        label: "Nuvora AI",
        href: "/ai",
        icon: Sparkles,
        comingSoon: true,
      },
    ],
  },
  {
    label: "SYSTEM",
    items: [
      {
        label: "Profile",
        href: "/profile",
        icon: User,
      },
      {
        label: "Settings",
        href: "/settings/organization",
        icon: Settings,
      },
    ],
  },
  {
    label: "HELP",
    items: [
      {
        label: "Help Center",
        href: "/help",
        icon: HelpCircle,
        comingSoon: true,
      },
    ],
  },
];

export function isNavItemActive(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
