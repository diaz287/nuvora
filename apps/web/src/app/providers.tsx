"use client";

import React, { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "@/components/ui/toast";
import { isApiClientError, setAuthFailureHandler } from "@/lib/api/client";
import {
  clearAuthAndRedirectToLogin,
  resetAuthRedirectFlag,
} from "@/features/auth/session";

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;

  if (isApiClientError(error)) {
    if ([400, 401, 403, 404, 409, 422].includes(error.status)) {
      return false;
    }
    return error.status === 0 || error.status === 429 || error.status >= 500;
  }

  return true;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: shouldRetryQuery,
            retryDelay: (attemptIndex) =>
              Math.min(1000 * 2 ** attemptIndex, 5000),
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  useEffect(() => {
    resetAuthRedirectFlag();
    setAuthFailureHandler(() => {
      queryClient.clear();
      clearAuthAndRedirectToLogin("/login");
    });

    return () => {
      setAuthFailureHandler(null);
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}
