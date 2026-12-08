import { expect, test } from "vitest";
import { mrWorkspaceScore, needsIidBackfill, pickMrWorkspace, type WorkspaceLike } from "./mr-workspace";

const t = { projectId: "p1", iid: 638, sourceBranch: "claude/x" };
const w = (o: Partial<WorkspaceLike>): WorkspaceLike => ({
  id: "w",
  projectId: "p1",
  branch: null,
  archivingAt: null,
  metadata: {},
  ...o,
});

test("metadata iid beats branch", () =>
  expect(pickMrWorkspace([w({ id: "a", branch: "claude/x" }), w({ id: "b", metadata: { "gitlab-mr.iid": 638 } })], t, "cur")).toEqual({
    kind: "existing",
    id: "b",
  }));

test("branch match when no metadata", () =>
  expect(pickMrWorkspace([w({ id: "a", branch: "claude/x" })], t, "cur")).toEqual({ kind: "existing", id: "a" }));

test("current workspace is reported as current", () =>
  expect(pickMrWorkspace([w({ id: "cur", branch: "claude/x" })], t, "cur")).toEqual({ kind: "current" }));

test("other project never matches", () =>
  expect(mrWorkspaceScore(w({ projectId: "p2", branch: "claude/x", metadata: { "gitlab-mr.iid": 638 } }), t)).toBe(0));

test("archiving workspace never matches", () =>
  expect(mrWorkspaceScore(w({ branch: "claude/x", archivingAt: "2026-12-06T00:00:00Z" }), t)).toBe(0));

test("different iid in metadata does not match", () => expect(mrWorkspaceScore(w({ metadata: { "gitlab-mr.iid": 1 } }), t)).toBe(0));

test("none when nothing matches", () => expect(pickMrWorkspace([w({ id: "a", branch: "main" })], t, "cur")).toEqual({ kind: "none" }));

test("needsIidBackfill", () => {
  expect(needsIidBackfill(w({}), 638)).toBe(true);
  expect(needsIidBackfill(w({ metadata: { "gitlab-mr.iid": 1 } }), 638)).toBe(true);
  expect(needsIidBackfill(w({ metadata: { "gitlab-mr.iid": 638 } }), 638)).toBe(false);
});
