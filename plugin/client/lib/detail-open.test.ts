import { describe, expect, test, vi } from "vitest";
import { createDetailRegistry, DETAIL_PANEL_ID } from "./detail-registry";
import { openMrDetailIn } from "./detail-open";

function fakeLayout(tabs: { id: string; panelId: string }[] = [], openThrows = false) {
  return {
    get: () => ({ tabs, panes: [{ id: "main-1", kind: "main" as const }] }),
    focus: vi.fn(),
    open: vi.fn(() => {
      if (openThrows) throw new Error("nope");
      return { tabId: "t", paneId: "main-1" };
    }),
  };
}

describe("openMrDetailIn", () => {
  test("opens a new detail tab in the main pane and queues the iid for it", () => {
    const registry = createDetailRegistry();
    const layout = fakeLayout();
    expect(openMrDetailIn(layout, "ws-2", 626, registry)).toBe(true);
    expect(layout.open).toHaveBeenCalledWith({ panelId: "mr-detail" }, { intent: "new", placement: { type: "pane", paneId: "main-1" } });
    expect(registry.claim("ws-2", "new-tab")).toBe(626);
  });

  test("focuses an existing detail tab for the same iid", () => {
    const registry = createDetailRegistry();
    registry.register("tab-a", 626);
    const layout = fakeLayout([{ id: "tab-a", panelId: DETAIL_PANEL_ID }]);
    expect(openMrDetailIn(layout, "ws-2", 626, registry)).toBe(true);
    expect(layout.focus).toHaveBeenCalledWith("tab-a");
    expect(layout.open).not.toHaveBeenCalled();
  });

  test("cancels the queued iid and returns false when open throws", () => {
    const registry = createDetailRegistry();
    expect(openMrDetailIn(fakeLayout([], true), "ws-2", 626, registry)).toBe(false);
    expect(registry.claim("ws-2", "later-tab")).toBeNull();
  });
});
