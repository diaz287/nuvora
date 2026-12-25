import React from "react";

export type ErrorVariant = 401 | 403 | 404 | 500 | "network" | "default";

export interface ErrorStateProps {
  status?: ErrorVariant;
  title?: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

const PRESETS: Record<
  ErrorVariant,
  { badge: string; title: string; description: string }
> = {
  401: {
    badge: "401",
    title: "Authentication required",
    description:
      "Your session has expired or is missing. Please sign in again.",
  },
  403: {
    badge: "403",
    title: "Access denied",
    description: "You don't have permission to perform this action.",
  },
  404: {
    badge: "404",
    title: "We couldn't find that page.",
    description:
      "The page or resource you're looking for doesn't exist or may have been moved.",
  },
  500: {
    badge: "500",
    title: "Something went wrong",
    description: "We couldn't complete your request. Please try again.",
  },
  network: {
    badge: "OFFLINE",
    title: "Unable to connect",
    description:
      "Nuvora couldn't reach the server. Check your connection and try again.",
  },
  default: {
    badge: "ERROR",
    title: "Something went wrong",
    description: "An unexpected error occurred. Please try again.",
  },
};

export function ErrorState({
  status = "default",
  title,
  description,
  action,
  secondaryAction,
  className = "",
}: ErrorStateProps) {
  const preset = PRESETS[status] ?? PRESETS.default;

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-xl border px-6 py-12 text-center ${className}`}
    >
      <span className="rounded-md bg-destructive/10 px-2.5 py-1 font-mono text-xs font-semibold text-destructive">
        {preset.badge}
      </span>
      <h2 className="mt-3 text-lg font-semibold">{title ?? preset.title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        {description ?? preset.description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-95"
            >
              {action.label}
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="rounded-lg border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted/60"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
