"use client";

import { AppShell } from "@/components/app-shell/app-shell";
import { ApiError } from "@/components/feedback/api-error";
import { DashboardSkeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { isApiClientError } from "@/lib/api/client";
import { ReactNode, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function AppLayout({ children }: { children: ReactNode }) {
  const { isLoading, isError, error, refetch, data: user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (
      user &&
      !user.activeOrganizationId &&
      pathname !== "/onboarding/organization"
    ) {
      router.push("/onboarding/organization");
    }
  }, [user, pathname, router]);

  if (
    isLoading ||
    (user &&
      !user.activeOrganizationId &&
      pathname !== "/onboarding/organization")
  ) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 md:p-8" aria-busy="true">
        <DashboardSkeleton />
      </div>
    );
  }

  if (isError || !user) {
    if (isApiClientError(error) && error.status === 401) {
      return null;
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
        <ApiError error={error} onRetry={() => void refetch()} />
      </main>
    );
  }

  if (!user.activeOrganizationId && pathname === "/onboarding/organization") {
    return (
      <main className="flex min-h-screen flex-col bg-gray-50">
        <header className="flex h-16 items-center border-b border-gray-200 bg-white px-6">
          <span className="text-xl font-bold text-gray-900">◈ NUVORA</span>
        </header>
        <div className="flex flex-1 items-center justify-center p-6">
          {children}
        </div>
      </main>
    );
  }

  return <AppShell>{children}</AppShell>;
}
