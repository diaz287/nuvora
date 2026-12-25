"use client";

import React from "react";
import { ErrorState } from "@/components/ui/error-state";

export interface GlobalErrorFallbackProps {
  onRetry: () => void;
}

export function GlobalErrorFallback({ onRetry }: GlobalErrorFallbackProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <ErrorState
        status={500}
        className="w-full max-w-md"
        action={{
          label: "Try Again",
          onClick: onRetry,
        }}
      />
    </main>
  );
}
