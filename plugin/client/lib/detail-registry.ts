/**
 * Paseo 0.19.1 gives plugin tabs no params, so the MR shown by each detail tab is tracked here.
 * The list queues an iid and opens a new tab; the tab claims the oldest queued iid for its
 * workspace on mount and persists it in its own tab state. Remove once panels accept params.
 */
export const DETAIL_PANEL_ID = "paseo-gitlab-mr-view/mr-detail";

export function createDetailRegistry() {
  const pending = new Map<string, number[]>();
  const byTab = new Map<string, number>();

  return {
    enqueue(workspaceId: string, iid: number) {
      pending.set(workspaceId, [...(pending.get(workspaceId) ?? []), iid]);
    },
    cancel(workspaceId: string, iid: number) {
      const queue = pending.get(workspaceId) ?? [];
      const at = queue.lastIndexOf(iid);
      if (at >= 0) queue.splice(at, 1);
    },
    /** Idempotent per tab: a re-render or a re-mount gets the same iid back. */
    claim(workspaceId: string, tabId: string): number | null {
      const known = byTab.get(tabId);
      if (known !== undefined) return known;
      const iid = pending.get(workspaceId)?.shift();
      if (iid === undefined) return null;
      byTab.set(tabId, iid);
      return iid;
    },
    register(tabId: string, iid: number) {
      byTab.set(tabId, iid);
    },
    findTab(openTabIds: readonly string[], iid: number): string | null {
      return openTabIds.find((id) => byTab.get(id) === iid) ?? null;
    },
  };
}

export const detailRegistry = createDetailRegistry();

export function detailTabIds(tabs: readonly { id: string; panelId: string }[]): string[] {
  return tabs.filter((t) => t.panelId === DETAIL_PANEL_ID).map((t) => t.id);
}

export function parseTabState(state: unknown): number | null {
  const iid = (state as { iid?: unknown } | null | undefined)?.iid;
  return typeof iid === "number" && Number.isInteger(iid) && iid > 0 ? iid : null;
}

export type DetailView = "overview" | "review";

export function parseTabView(state: unknown): DetailView {
  return (state as { view?: unknown } | null | undefined)?.view === "review" ? "review" : "overview";
}
