"use client";

import React, { useEffect } from "react";
import { GlobalErrorFallback } from "@/components/feedback/global-error";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        <GlobalErrorFallback onRetry={reset} />
      </body>
    </html>
  );
}
