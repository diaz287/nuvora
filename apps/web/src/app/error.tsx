"use client";

import React, { useEffect } from "react";
import { ErrorState } from "@/components/ui/error-state";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Kirim ke logger/observability internal saja, jangan tampilkan ke UI
    void error;
  }, [error]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-6">
      <ErrorState
        status={500}
        action={{
          label: "Try Again",
          onClick: reset,
        }}
      />
    </main>
  );
}
