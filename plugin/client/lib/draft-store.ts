import { useCallback, useSyncExternalStore } from "react";

/**
 * Reply/comment drafts live outside React so they survive panel remounts.
 * Tab-close cleanup is intentionally omitted: drafts are cleared on a successful post and
 * leftover strings are negligible.
 */
export function createDraftStore() {
  const drafts = new Map<string, string>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  return {
    get(key: string): string {
      return drafts.get(key) ?? "";
    },
    set(key: string, text: string) {
      drafts.set(key, text);
      emit();
    },
    clear(key: string) {
      drafts.delete(key);
      emit();
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const draftStore = createDraftStore();

/** target is a discussion id or "comment". */
export function draftKey(tabId: string, target: string): string {
  return `${tabId}:${target}`;
}

export function useDraft(key: string): [string, (text: string) => void] {
  const text = useSyncExternalStore(
    draftStore.subscribe,
    () => draftStore.get(key),
    () => "",
  );
  const setText = useCallback((next: string) => draftStore.set(key, next), [key]);
  return [text, setText];
}
