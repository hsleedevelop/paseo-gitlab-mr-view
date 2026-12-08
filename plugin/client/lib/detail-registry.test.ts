import { describe, expect, test } from "vitest";
import { createDetailRegistry, detailTabIds, parseTabState, parseTabView } from "./detail-registry";

describe("detail registry", () => {
  test("a new tab claims the MR queued for its workspace", () => {
    const r = createDetailRegistry();
    r.enqueue("w1", 7);
    expect(r.claim("w1", "t1")).toBe(7);
  });

  test("claiming twice for the same tab is idempotent", () => {
    const r = createDetailRegistry();
    r.enqueue("w1", 7);
    r.enqueue("w1", 8);
    expect(r.claim("w1", "t1")).toBe(7);
    expect(r.claim("w1", "t1")).toBe(7);
    expect(r.claim("w1", "t2")).toBe(8);
  });

  test("queues are per workspace", () => {
    const r = createDetailRegistry();
    r.enqueue("w1", 7);
    expect(r.claim("w2", "t1")).toBeNull();
    expect(r.claim("w1", "t2")).toBe(7);
  });

  test("cancel drops a queued MR whose tab failed to open", () => {
    const r = createDetailRegistry();
    r.enqueue("w1", 7);
    r.cancel("w1", 7);
    expect(r.claim("w1", "t1")).toBeNull();
  });

  test("findTab returns the open tab showing the MR", () => {
    const r = createDetailRegistry();
    r.register("t1", 7);
    r.register("t2", 8);
    expect(r.findTab(["t1", "t2"], 8)).toBe("t2");
  });

  test("findTab ignores tabs that were closed", () => {
    const r = createDetailRegistry();
    r.register("t1", 7);
    expect(r.findTab([], 7)).toBeNull();
  });
});

describe("detailTabIds", () => {
  test("keeps only this plugin's detail tabs", () => {
    const tabs = [
      { id: "a", panelId: "paseo-gitlab-mr-view/mr-detail" },
      { id: "b", panelId: "paseo-gitlab-mr-view/mr-list" },
      { id: "c", panelId: "other/mr-detail" },
    ];
    expect(detailTabIds(tabs)).toEqual(["a"]);
  });
});

describe("parseTabState", () => {
  test("reads a persisted iid", () => expect(parseTabState({ iid: 7 })).toBe(7));
  test("rejects anything else", () => {
    expect(parseTabState(undefined)).toBeNull();
    expect(parseTabState({ iid: "x" })).toBeNull();
    expect(parseTabState({ iid: -1 })).toBeNull();
  });
});

describe("parseTabView", () => {
  test("reads a persisted view", () => expect(parseTabView({ iid: 1, view: "review" })).toBe("review"));
  test("defaults to overview", () => {
    expect(parseTabView({ iid: 1 })).toBe("overview");
    expect(parseTabView({ view: "x" })).toBe("overview");
    expect(parseTabView(null)).toBe("overview");
  });
});
