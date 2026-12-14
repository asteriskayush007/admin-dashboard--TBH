import { create } from 'zustand';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaState {
  isOnline: boolean;
  isStandalone: boolean;
  installPromptEvent: BeforeInstallPromptEvent | null;
  updateAvailable: boolean;
  waitingRegistration: ServiceWorkerRegistration | null;
  dismissedUpdate: boolean;
  setOnline: (online: boolean) => void;
  setStandalone: (standalone: boolean) => void;
  setInstallPromptEvent: (event: BeforeInstallPromptEvent | null) => void;
  setUpdateWaiting: (registration: ServiceWorkerRegistration | null) => void;
  dismissUpdateBanner: () => void;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  applyUpdate: () => void;
}

export const usePwaStore = create<PwaState>((set, get) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isStandalone:
    typeof window !== 'undefined'
      ? window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as { standalone?: boolean }).standalone)
      : false,
  installPromptEvent: null,
  updateAvailable: false,
  waitingRegistration: null,
  dismissedUpdate: false,

  setOnline: (isOnline) => set({ isOnline }),
  setStandalone: (isStandalone) => set({ isStandalone }),
  setInstallPromptEvent: (installPromptEvent) => set({ installPromptEvent }),

  setUpdateWaiting: (waitingRegistration) =>
    set({
      waitingRegistration,
      updateAvailable: Boolean(waitingRegistration),
      dismissedUpdate: false,
    }),

  dismissUpdateBanner: () => set({ dismissedUpdate: true }),

  promptInstall: async () => {
    const promptEvent = get().installPromptEvent;
    if (!promptEvent) return 'unavailable';

    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      set({ installPromptEvent: null });
    }
    return outcome;
  },

  applyUpdate: () => {
    const waiting = get().waitingRegistration?.waiting;
    if (!waiting) {
      window.location.reload();
      return;
    }
    waiting.postMessage({ type: 'SKIP_WAITING' });
  },
}));
