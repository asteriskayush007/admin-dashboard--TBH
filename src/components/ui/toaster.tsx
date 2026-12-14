import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore, type ToastVariant } from '@/stores/toastStore';
import { cn } from '@/lib/cn';

const VARIANT_STYLES: Record<
  ToastVariant,
  { icon: typeof Info; accent: string; iconColor: string }
> = {
  default: {
    icon: Info,
    accent: 'border-border',
    iconColor: 'text-foreground',
  },
  info: {
    icon: Info,
    accent: 'border-l-4 border-l-sky-500',
    iconColor: 'text-sky-600 dark:text-sky-400',
  },
  success: {
    icon: CheckCircle2,
    accent: 'border-l-4 border-l-emerald-500',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  warning: {
    icon: AlertTriangle,
    accent: 'border-l-4 border-l-amber-500',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
  error: {
    icon: XCircle,
    accent: 'border-l-4 border-l-destructive',
    iconColor: 'text-destructive',
  },
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => {
        const config = VARIANT_STYLES[item.variant];
        const Icon = config.icon;

        return (
          <div
            key={item.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 text-card-foreground shadow-elevated transition-all',
              config.accent
            )}
          >
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', config.iconColor)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-subtle hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
