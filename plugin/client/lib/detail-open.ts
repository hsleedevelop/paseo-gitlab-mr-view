import { detailRegistry, detailTabIds } from "./detail-registry";

type DetailLayout = {
  get(): { tabs: readonly { id: string; panelId: string }[]; panes: readonly { id: string; kind: string }[] };
  focus(tabId: string): void;
  open(target: { panelId: string }, options: { intent: "new"; placement: { type: "pane"; paneId: string } | { type: "focused" } }): unknown;
};

/** Opens (or focuses) the MR detail tab for `iid` in a workspace's main pane. False when it can't. */
export function openMrDetailIn(
  layout: DetailLayout,
  workspaceId: string,
  iid: number,
  registry: Pick<typeof detailRegistry, "findTab" | "enqueue" | "cancel"> = detailRegistry,
): boolean {
  try {
    const state = layout.get();
    const existing = registry.findTab(detailTabIds(state.tabs), iid);
    if (existing) {
      layout.focus(existing);
      return true;
    }
    const main = state.panes.find((p) => p.kind === "main");
    // Queue before opening: the new tab claims the iid when it mounts, which may happen during open().
    registry.enqueue(workspaceId, iid);
    try {
      layout.open({ panelId: "mr-detail" }, { intent: "new", placement: main ? { type: "pane", paneId: main.id } : { type: "focused" } });
    } catch (error) {
      registry.cancel(workspaceId, iid);
      throw error;
    }
    return true;
  } catch {
    return false;
  }
}
