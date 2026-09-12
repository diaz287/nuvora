import { User } from "lucide-react";

interface DashboardHeaderProps {
  userName?: string;
}

export function DashboardHeader({ userName }: DashboardHeaderProps) {
  return (
    <header className="mb-8 flex flex-col gap-1">
      <h1 className="text-2xl font-semibold text-gray-900">
        Good morning{userName ? `, ${userName}` : ""} 👋
      </h1>
      <p className="text-sm text-gray-500">
        Here&apos;s what&apos;s happening today.
      </p>
    </header>
  );
}
