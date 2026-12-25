"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  duration?: number;
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id">) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DEFAULT_DURATION: Record<ToastVariant, number> = {
  success: 3500,
  info: 4000,
  warning: 5000,
  error: 6500,
};

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: "border-emerald-500/40 bg-background text-foreground",
  info: "border-sky-500/40 bg-background text-foreground",
  warning: "border-amber-500/40 bg-background text-foreground",
  error: "border-destructive/50 bg-background text-foreground",
};

const BADGE_ICON: Record<ToastVariant, { symbol: string; color: string }> = {
  success: { symbol: "✓", color: "text-emerald-600" },
  info: { symbol: "ⓘ", color: "text-sky-600" },
  warning: { symbol: "⚠", color: "text-amber-600" },
  error: { symbol: "×", color: "text-destructive" },
};

function ToastCard({
  item,
  onDismiss,
  role,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
  role: "status" | "alert";
}) {
  const icon = BADGE_ICON[item.variant];

  return (
    <div
      role={role}
      className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg animate-[nuvora-toast-in_var(--motion-normal)_ease-out] ${VARIANT_STYLES[item.variant]}`}
    >
      <span
        className={`mt-0.5 text-sm font-bold leading-none ${icon.color}`}
        aria-hidden="true"
      >
        {icon.symbol}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {item.description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={
          role === "alert" ? "Close error notification" : "Close notification"
        }
        className="rounded px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted"
      >
        ×
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (item: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const duration = item.duration ?? DEFAULT_DURATION[item.variant];

      setToasts((prev) => [...prev.slice(-4), { ...item, id, duration }]);

      if (duration > 0) {
        const timer = setTimeout(() => dismiss(id), duration);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const politeToasts = toasts.filter((t) => t.variant !== "error");
  const assertiveToasts = toasts.filter((t) => t.variant === "error");

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        <div
          aria-live="assertive"
          aria-relevant="additions removals"
          className="flex flex-col gap-2"
        >
          {assertiveToasts.map((item) => (
            <ToastCard
              key={item.id}
              item={item}
              onDismiss={dismiss}
              role="alert"
            />
          ))}
        </div>

        <div
          aria-live="polite"
          aria-relevant="additions removals"
          className="flex flex-col gap-2"
        >
          {politeToasts.map((item) => (
            <ToastCard
              key={item.id}
              item={item}
              onDismiss={dismiss}
              role="status"
            />
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
