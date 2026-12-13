// "Main menu" during setup: lets people peek at the tabs before the first session is done.
// Kept in memory only, so a fresh launch goes straight back to setup.
import { useSyncExternalStore } from 'react';

let browsing = false;
const listeners = new Set<() => void>();

export function setBrowsingDuringSetup(value: boolean) {
  if (browsing === value) return;
  browsing = value;
  listeners.forEach((l) => l());
}

export function useBrowsingDuringSetup(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => browsing,
    () => false,
  );
}
