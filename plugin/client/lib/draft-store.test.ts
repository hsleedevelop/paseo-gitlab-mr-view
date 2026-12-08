import { describe, expect, test, vi } from "vitest";
import { createDraftStore, draftKey } from "./draft-store";

describe("draft store", () => {
  test("get defaults to empty string", () => {
    expect(createDraftStore().get("a")).toBe("");
  });

  test("set then get", () => {
    const s = createDraftStore();
    s.set("a", "hello");
    expect(s.get("a")).toBe("hello");
  });

  test("clear resets to empty string", () => {
    const s = createDraftStore();
    s.set("a", "hello");
    s.clear("a");
    expect(s.get("a")).toBe("");
  });

  test("listeners fire on set and clear, not after unsubscribe", () => {
    const s = createDraftStore();
    const fn = vi.fn();
    const off = s.subscribe(fn);
    s.set("a", "x");
    s.clear("a");
    expect(fn).toHaveBeenCalledTimes(2);
    off();
    s.set("a", "y");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  test("keys are independent", () => {
    const s = createDraftStore();
    s.set("a", "1");
    s.set("b", "2");
    s.clear("a");
    expect(s.get("a")).toBe("");
    expect(s.get("b")).toBe("2");
  });

  test("draftKey joins tab id and target", () => {
    expect(draftKey("t1", "comment")).toBe("t1:comment");
  });
});
