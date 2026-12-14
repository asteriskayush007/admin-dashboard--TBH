import {
  usePwaStore,
  type BeforeInstallPromptEvent,
} from '@/stores/pwaStore';

let initialized = false;

export function initPwaLifecycle(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const store = usePwaStore.getState();

  // Online / offline status tracking (never queues sensitive API mutations offline)
  store.setOnline(navigator.onLine);
  window.addEventListener('online', () => usePwaStore.getState().setOnline(true));
  window.addEventListener('offline', () => usePwaStore.getState().setOnline(false));

  // Standalone display-mode listener
  const displayModeQuery = window.matchMedia('(display-mode: standalone)');
  store.setStandalone(
    displayModeQuery.matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone)
  );
  displayModeQuery.addEventListener('change', (evt) => {
    usePwaStore.getState().setStandalone(evt.matches);
  });

  // Capture browser install prompt cleanly
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    usePwaStore
      .getState()
      .setInstallPromptEvent(event as BeforeInstallPromptEvent);
  });

  window.addEventListener('appinstalled', () => {
    usePwaStore.getState().setInstallPromptEvent(null);
    usePwaStore.getState().setStandalone(true);
  });

  // Register secure Service Worker (static-only caching)
  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          if (registration.waiting) {
            usePwaStore.getState().setUpdateWaiting(registration);
          }

          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;

            installing.addEventListener('statechange', () => {
              if (
                installing.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                usePwaStore.getState().setUpdateWaiting(registration);
              }
            });
          });
        })
        .catch(() => {
          // Non-fatal in unsupported dev contexts
        });
    });
  }
}
