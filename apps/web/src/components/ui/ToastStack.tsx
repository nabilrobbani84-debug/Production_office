import React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { useOfficeStore } from "../../stores/officeStore";

const ICON_MAP = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
};

const BORDER_MAP = {
  info: "border-sky-500/40",
  success: "border-emerald-500/40",
  warning: "border-amber-500/40",
  error: "border-red-500/50",
};

const ICON_COLOR = {
  info: "text-sky-400",
  success: "text-emerald-400",
  warning: "text-amber-400",
  error: "text-red-400",
};

export const ToastStack: React.FC = () => {
  const toasts = useOfficeStore((s) => s.toasts);
  const dismissToast = useOfficeStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 top-16 z-50 flex w-80 flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = ICON_MAP[toast.level] ?? Info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-md border bg-[#0a152b]/95 px-3.5 py-2.5 shadow-xl ${BORDER_MAP[toast.level]}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_COLOR[toast.level]}`} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-100">{toast.title}</div>
              {toast.message && (
                <div className="mt-0.5 text-[11px] leading-snug text-slate-300">{toast.message}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-slate-400 hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
