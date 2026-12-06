import { describe, expect, test } from "vitest";
import { toDetail, toSummary } from "./mappers";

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
