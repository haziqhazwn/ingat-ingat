"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

type ToastType = "success" | "error";

export type ToastAction = {
  label: string;
  onClick: () => void;
};

type ToastData = {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
};

type ToastContextValue = {
  showToast: (
    message: string,
    type?: ToastType,
    durationMs?: number,
    action?: ToastAction
  ) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_EXIT_MS = 200;

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const counterRef = useRef(0);
  const [leavingIds, setLeavingIds] = useState<number[]>([]);
  const leavingRef = useRef<Set<number>>(new Set());

  const removeToast = useCallback((id: number) => {
    if (leavingRef.current.has(id)) return;
    leavingRef.current.add(id);
    setLeavingIds((prev) => [...prev, id]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, TOAST_EXIT_MS);
  }, []);

  const showToast = useCallback(
    (
      message: string,
      type: ToastType = "success",
      durationMs = 3500,
      action?: ToastAction
    ) => {
      const id = counterRef.current + 1;
      counterRef.current = id;
      setToasts((prev) => [...prev, { id, message, type, action }]);

      window.setTimeout(() => {
        removeToast(id);
      }, durationMs);
    },
    [removeToast]
  );

  const dismissToast = useCallback(
    (id: number) => {
      removeToast(id);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-4 pt-[calc(0.5rem+env(safe-area-inset-top))]"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast ${
              leavingIds.includes(toast.id) ? "toast-leaving" : ""
            } pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-5 py-3 text-base font-medium shadow-lg ${
              toast.type === "success"
                ? "bg-hijau-tua text-white"
                : "bg-amber-50 text-amber-900 ring-1 ring-amber-300"
            }`}
          >
            <span
              className={
                toast.action ? "flex-1 text-left" : "text-center"
              }
            >
              {toast.message}
            </span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismissToast(toast.id);
                }}
                className="min-h-11 shrink-0 rounded-xl bg-white px-4 py-2 text-base font-semibold text-hijau-tua transition-colors hover:bg-krim focus-visible:ring-3 focus-visible:ring-white/60"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
