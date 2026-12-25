import React from "react";
import { Spinner } from "./spinner";

export interface LoadingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isPending?: boolean;
  loadingText?: string;
  variant?: "primary" | "secondary" | "destructive" | "ghost";
}

const VARIANT_MAP = {
  primary: "bg-primary text-primary-foreground hover:opacity-95",
  secondary: "border bg-background hover:bg-muted/60",
  destructive: "bg-destructive text-destructive-foreground hover:opacity-95",
  ghost: "hover:bg-muted/60",
};

export function LoadingButton({
  isPending = false,
  loadingText,
  variant = "primary",
  disabled,
  className = "",
  children,
  ...props
}: LoadingButtonProps) {
  return (
    <button
      type={props.type ?? "button"}
      disabled={disabled || isPending}
      aria-busy={isPending}
      data-loading={isPending ? "true" : "false"}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-60 whitespace-nowrap ${VARIANT_MAP[variant]} ${className}`}
      {...props}
    >
      {isPending && <Spinner size="sm" label={loadingText ?? "Loading"} />}
      <span>{isPending && loadingText ? loadingText : children}</span>
    </button>
  );
}
