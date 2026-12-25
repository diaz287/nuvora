"use client";

import React from "react";
import { isApiClientError } from "@/lib/api/errors";
import { ErrorState, type ErrorVariant } from "@/components/ui/error-state";

export interface ApiErrorProps {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}

function resolveVariant(status?: number, code?: string): ErrorVariant {
  if (code === "NETWORK_ERROR" || status === 0) return "network";
  if (status === 401) return 401;
  if (status === 403) return 403;
  if (status === 404) return 404;
  if (status !== undefined && status >= 500) return 500;
  return "default";
}

export function ApiError({ error, onRetry, className }: ApiErrorProps) {
  if (isApiClientError(error)) {
    const variant = resolveVariant(error.status, error.code);
    const isServerError = variant === 500;
    return (
      <ErrorState
        status={variant}
        title={isServerError ? undefined : error.message}
        description={
          !isServerError && error.errors && error.errors.length > 0
            ? error.errors.map((e) => e.message).join(" • ")
            : undefined
        }
        action={onRetry ? { label: "Try Again", onClick: onRetry } : undefined}
        className={className}
      />
    );
  }

  return (
    <ErrorState
      status={500}
      action={onRetry ? { label: "Try Again", onClick: onRetry } : undefined}
      className={className}
    />
  );
}
