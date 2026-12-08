import { describe, expect, test, vi } from "vitest";
import { CHANGES_PANEL_ID, openChangesFor, openChangesIn } from "./changes-panel";

function fakeLayout(opts: { openThrows?: boolean; showThrows?: boolean } = {}) {
  const open = vi.fn(() => {
    if (opts.openThrows) throw new Error("no layout");
    return { tabId: "t", paneId: "p" };
  });
  const show = vi.fn(() => {
    if (opts.showThrows) throw new Error("no explorer");
  });
  return { layout: { open, explorer: { show } }, open, show };
}

describe("openChangesIn", () => {
  test("opens paseo/changes in the explorer and shows it", () => {
    const { layout, open, show } = fakeLayout();
    expect(openChangesIn(layout)).toBe(true);
    expect(CHANGES_PANEL_ID).toBe("paseo/changes");
    expect(open).toHaveBeenCalledWith({ panelId: "paseo/changes" }, { placement: { type: "explorer" } });
    expect(show).toHaveBeenCalledTimes(1);
  });

  test("returns false without showing when open throws", () => {
    const { layout, show } = fakeLayout({ openThrows: true });
    expect(openChangesIn(layout)).toBe(false);
    expect(show).not.toHaveBeenCalled();
  });

  test("returns false when show throws", () => {
    const { layout } = fakeLayout({ showThrows: true });
    expect(openChangesIn(layout)).toBe(false);
  });
});

describe("openChangesFor", () => {
  test("returns false when getting the layout throws", () => {
    expect(openChangesFor(() => { throw new Error("unknown workspace"); })).toBe(false);
  });
  test("returns false when there is no layout", () => {
    expect(openChangesFor(() => null)).toBe(false);
  });
  test("opens Changes when the layout is available", () => {
    const { layout, open } = fakeLayout();
    expect(openChangesFor(() => layout)).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
  });
});
