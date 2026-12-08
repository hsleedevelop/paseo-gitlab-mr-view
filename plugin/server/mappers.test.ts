import { describe, expect, test } from "vitest";
import { approveAction } from "../shared/contracts";
import { toDetail, toDrafts, toSummary, toThreads } from "./mappers";

const user = (name: string, username = name.toLowerCase()) => ({ id: 1, name, username });

const rawMr = (over: Record<string, unknown> = {}) => ({
  iid: 7,
  title: "Fix login",
  state: "opened",
  draft: false,
  author: user("Alice"),
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-05T00:00:00Z",
  source_branch: "feature/login",
  target_branch: "develop",
  web_url: "https://gitlab.example/g/r/-/merge_requests/7",
  description: "Body",
  labels: ["bug"],
  assignees: [user("Park")],
  reviewers: [user("Lee")],
  head_pipeline: { status: "success" },
  ...over,
});

const approvals = (over: Record<string, unknown> = {}) => ({
  approved: false,
  approved_by: [],
  user_has_approved: false,
  user_can_approve: true,
  ...over,
});

describe("toSummary", () => {
  test("maps author, timestamps, and web url", () => {
    expect(toSummary(rawMr())).toEqual({
      iid: 7,
      title: "Fix login",
      draft: false,
      authorName: "Alice",
      updatedAt: "2026-12-05T00:00:00Z",
      sourceBranch: "feature/login",
      webUrl: "https://gitlab.example/g/r/-/merge_requests/7",
    });
  });
});

describe("web url", () => {
  test("http web_url from a misconfigured external_url is upgraded to https", () => {
    expect(toSummary(rawMr({ web_url: "http://gitlab.example/g/r/-/merge_requests/7" })).webUrl).toBe(
      "https://gitlab.example/g/r/-/merge_requests/7",
    );
  });
});

describe("toDetail", () => {
  test("no pipeline maps to null", () => {
    expect(toDetail(rawMr({ head_pipeline: null }), approvals()).pipelineStatus).toBeNull();
  });

  test("pipeline status is passed through", () => {
    expect(toDetail(rawMr(), approvals()).pipelineStatus).toBe("success");
  });

  test("null description becomes empty string", () => {
    expect(toDetail(rawMr({ description: null }), approvals()).description).toBe("");
  });

  test("approvers come from approved_by user names", () => {
    const d = toDetail(rawMr(), approvals({ approved_by: [{ user: user("Kim") }] }));
    expect(d.approvedBy).toEqual(["Kim"]);
    expect(d.approved).toBe(false);
  });

  test("people fields become display names", () => {
    const d = toDetail(rawMr(), approvals());
    expect(d.reviewers).toEqual(["Lee"]);
    expect(d.assignees).toEqual(["Park"]);
    expect(d.authorUsername).toBe("alice");
    expect(d.labels).toEqual(["bug"]);
    expect(d.targetBranch).toBe("develop");
  });
});

describe("toDetail approval state", () => {
  test("maps user_has_approved/user_can_approve", () => {
    const d = toDetail(rawMr(), approvals({ user_has_approved: true, user_can_approve: false }));
    expect(d.userHasApproved).toBe(true);
    expect(d.userCanApprove).toBe(false);
  });
});

const MR_URL = "https://gitlab.example/g/r/-/merge_requests/7";
const note = (over: Record<string, unknown> = {}) => ({
  id: 11,
  type: null,
  system: false,
  resolvable: false,
  author: { name: "Alice", username: "alice" },
  body: "hi",
  created_at: "2026-12-05T00:00:00Z",
  ...over,
});
const disc = (notes: unknown[], id = "d1") => ({ id, individual_note: false, resolvable: false, notes });
const diffNote = (position: Record<string, unknown>, over: Record<string, unknown> = {}) =>
  note({ type: "DiffNote", position, ...over });

describe("toThreads", () => {
  test("drops system-only discussions", () => {
    const d = disc([diffNote({ new_path: "a.ts", new_line: 1, old_path: "a.ts", old_line: null }, { system: true })]);
    expect(toThreads([d], MR_URL)).toHaveLength(0);
  });

  test("drops system notes inside a thread", () => {
    const t = toThreads([disc([note(), note({ id: 12, system: true })])], MR_URL);
    expect(t[0].notes).toHaveLength(1);
  });

  test("marks DiffNote threads inline with new_path/new_line", () => {
    const t = toThreads([disc([diffNote({ new_path: "a.ts", new_line: 42, old_path: "a.ts", old_line: null })])], MR_URL);
    expect(t[0]).toMatchObject({ kind: "inline", position: { path: "a.ts", line: 42, side: "new" } });
  });

  test("falls back to old_path/old_line", () => {
    const t = toThreads([disc([diffNote({ new_path: "a.ts", new_line: null, old_path: "b.ts", old_line: 7 })])], MR_URL);
    expect(t[0].position).toEqual({ path: "b.ts", line: 7, side: "old" });
  });

  test("general thread has null position", () => {
    const t = toThreads([disc([note({ type: null })])], MR_URL);
    expect(t[0]).toMatchObject({ kind: "general", position: null });
  });

  test("resolved uses resolvable notes only", () => {
    const r = (notes: unknown[]) => toThreads([disc(notes)], MR_URL)[0];
    expect(r([note({ resolvable: true, resolved: true }), note({ id: 12, resolvable: false })])).toMatchObject({
      resolvable: true,
      resolved: true,
    });
    expect(
      r([note({ resolvable: true, resolved: true }), note({ id: 12, resolvable: true, resolved: false })]).resolved,
    ).toBe(false);
    expect(r([note()])).toMatchObject({ resolvable: false, resolved: false });
  });

  test("webUrl points at first note", () => {
    expect(toThreads([disc([note({ id: 11 }), note({ id: 12 })])], MR_URL)[0].webUrl).toBe(`${MR_URL}#note_11`);
  });

  test("sorts by first note created_at ascending", () => {
    const late = disc([note({ created_at: "2026-12-05T10:00:00Z" })], "late");
    const early = disc([note({ id: 12, created_at: "2026-12-05T01:00:00Z" })], "early");
    expect(toThreads([late, early], MR_URL).map((t) => t.id)).toEqual(["early", "late"]);
  });
});

describe("approveAction", () => {
  const mr = (state: "opened" | "merged", userHasApproved: boolean, userCanApprove: boolean) => ({
    state,
    userHasApproved,
    userCanApprove,
  });
  test("derives the action", () => {
    expect(approveAction(mr("opened", true, false))).toBe("unapprove");
    expect(approveAction(mr("opened", false, true))).toBe("approve");
    expect(approveAction(mr("opened", false, false))).toBeNull();
    expect(approveAction(mr("merged", false, true))).toBeNull();
  });
});

describe("toDrafts", () => {
  const draft = (over: Record<string, unknown>) => ({ id: 1, author_id: 2, note: "n", discussion_id: null, position: null, ...over });
  test("new_line wins", () => {
    const r = toDrafts([draft({ position: { new_path: "a.ts", new_line: 4, old_path: "b.ts", old_line: 2 } })]);
    expect(r).toEqual([{ id: 1, body: "n", position: { path: "a.ts", line: 4, side: "new" }, discussionId: null }]);
  });
  test("old side only", () => {
    expect(toDrafts([draft({ position: { new_path: "a.ts", new_line: null, old_path: "b.ts", old_line: 7 } })])[0].position).toEqual({ path: "b.ts", line: 7, side: "old" });
  });
  test("null position and discussion id", () => {
    expect(toDrafts([draft({ discussion_id: "abc" })])[0]).toMatchObject({ position: null, discussionId: "abc" });
  });
});
