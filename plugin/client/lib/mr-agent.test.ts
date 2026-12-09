import { expect, test } from "vitest";
import { type AgentLike, byNewest, defaultModelSelection, isMrAgent } from "./mr-agent";

const a = (o: Partial<AgentLike>): AgentLike => ({
  id: "a",
  workspaceId: "w",
  status: "idle",
  background: false,
  createdAt: "2026-12-01T00:00:00Z",
  metadata: { "gitlab-mr.iid": 183 },
  ...o,
});

test("newest MR agent first", () =>
  expect([a({ id: "old" }), a({ id: "new", createdAt: "2026-12-02T00:00:00Z" })].sort(byNewest)[0]?.id).toBe("new"));

test("matches only this MR's usable agents in the workspace", () => {
  expect(isMrAgent(a({}), "w", 183)).toBe(true);
  const cases: Partial<AgentLike>[] = [
    { metadata: { "gitlab-mr.iid": 1 } },
    { workspaceId: "x" },
    { status: "closed" },
    { background: true },
    { metadata: {} },
  ];
  for (const o of cases) expect(isMrAgent(a(o), "w", 183)).toBe(false);
});

test("default model wins, else first selectable", () => {
  expect(defaultModelSelection("claude", [{ id: "a" }, { id: "b", isDefault: true }])).toBe("claude/b");
  expect(defaultModelSelection("claude", [{ id: "a", isSelectable: false }, { id: "b" }])).toBe("claude/b");
  expect(defaultModelSelection("claude", [])).toBeNull();
  expect(defaultModelSelection("claude", undefined)).toBeNull();
});
