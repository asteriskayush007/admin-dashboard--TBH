import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePwaStore } from '@/stores/pwaStore';
import { toast } from '@/stores/toastStore';

export function PwaInstallButton() {
  const installPromptEvent = usePwaStore((s) => s.installPromptEvent);
  const isStandalone = usePwaStore((s) => s.isStandalone);
  const promptInstall = usePwaStore((s) => s.promptInstall);

  if (isStandalone || !installPromptEvent) return null;

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      toast.success(
        'FoodOps Admin Installed',
        'Launch FoodOps Admin directly from your desktop or home screen.'
      );
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleInstall}
      aria-label="Install App"
    >
      <Download className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Install App</span>
    </Button>
  );
}

export function PwaStatusBanner() {
  const isOnline = usePwaStore((s) => s.isOnline);
  const updateAvailable = usePwaStore((s) => s.updateAvailable);
  const dismissedUpdate = usePwaStore((s) => s.dismissedUpdate);
  const applyUpdate = usePwaStore((s) => s.applyUpdate);
  const dismissUpdateBanner = usePwaStore((s) => s.dismissUpdateBanner);

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Offline Mode:</strong> Read-only cached shell active. Order
            mutations, payment actions, and live data queries are disabled until
            reconnected.
          </span>
        </div>
      )}

      {updateAvailable && !dismissedUpdate && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 z-[65] flex max-w-sm items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-card-foreground shadow-elevated"
        >
          <RefreshCw className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold text-foreground">
              New Admin version available
            </p>
            <p className="text-muted-foreground">
              Reload to activate updated static assets.
            </p>
          </div>
          <Button type="button" size="xs" onClick={applyUpdate}>
            Update
          </Button>
          <button
            type="button"
            onClick={dismissUpdateBanner}
            aria-label="Dismiss update notification"
            className="rounded-md p-1 text-muted-foreground hover:bg-subtle hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
