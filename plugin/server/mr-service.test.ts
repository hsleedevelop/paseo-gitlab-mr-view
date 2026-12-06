import { describe, expect, test } from "vitest";
import { buildListPath, createMrService } from "./mr-service";
import { GitLabError, type GitLabTransport } from "./transport";

const BASE = "projects/:fullpath/merge_requests?state=opened&per_page=50&order_by=updated_at";
const person = { name: "Alice", username: "alice" };
const rawMr = {
  iid: 7,
  title: "Fix login",
  state: "opened",
  draft: false,
  author: person,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-05T00:00:00Z",
  source_branch: "feature/login",
  target_branch: "develop",
  web_url: "https://gitlab.example/g/r/-/merge_requests/7",
  description: null,
  labels: [],
  assignees: [],
  reviewers: [],
  head_pipeline: null,
};

function fakeTransport(routes: Record<string, unknown>) {
  const calls: string[] = [];
  const transport: GitLabTransport = {
    async get(path) {
      calls.push(path);
      if (!(path in routes)) throw new Error(`unexpected path ${path}`);
      const value = routes[path];
      if (value instanceof Error) throw value;
      return value;
    },
  };
  return { transport, calls };
}

describe("buildListPath", () => {
  test("all", () => expect(buildListPath("all", "alice")).toBe(BASE));
  test("mine", () => expect(buildListPath("mine", "alice")).toBe(`${BASE}&scope=created_by_me`));
  test("review", () => expect(buildListPath("review", "alice")).toBe(`${BASE}&reviewer_username=alice`));
});

describe("createMrService.list", () => {
  const routes = {
    "projects/:fullpath": { path_with_namespace: "g/r" },
    user: { username: "alice" },
    [BASE]: [rawMr],
    [`${BASE}&reviewer_username=alice`]: [],
  };

  test("returns project path and summaries", async () => {
    const { transport } = fakeTransport(routes);
    const result = await createMrService(transport).list({ cwd: "/repo", filter: "all" });
    expect(result).toEqual({
      ok: true,
      projectPath: "g/r",
      items: [expect.objectContaining({ iid: 7, authorName: "Alice" })],
    });
  });

  test("current user is fetched once across calls", async () => {
    const { transport, calls } = fakeTransport(routes);
    const svc = createMrService(transport);
    await svc.list({ cwd: "/repo", filter: "all" });
    await svc.list({ cwd: "/repo", filter: "review" });
    expect(calls.filter((c) => c === "user")).toHaveLength(1);
    expect(calls).toContain(`${BASE}&reviewer_username=alice`);
  });

  test("GitLabError becomes an error result", async () => {
    const { transport } = fakeTransport({
      ...routes,
      "projects/:fullpath": new GitLabError("NOT_GITLAB", "none of the git remotes"),
    });
    const result = await createMrService(transport).list({ cwd: "/repo", filter: "all" });
    expect(result).toEqual({ ok: false, error: { code: "NOT_GITLAB", message: "none of the git remotes" } });
  });

  test("other exceptions become UNKNOWN", async () => {
    const { transport } = fakeTransport({ ...routes, [BASE]: [{ nonsense: true }] });
    const result = await createMrService(transport).list({ cwd: "/repo", filter: "all" });
    expect(result).toMatchObject({ ok: false, error: { code: "UNKNOWN" } });
  });

  test("empty cwd is NO_DIRECTORY without calling GitLab", async () => {
    const { transport, calls } = fakeTransport(routes);
    const result = await createMrService(transport).list({ cwd: "", filter: "all" });
    expect(result).toMatchObject({ ok: false, error: { code: "NO_DIRECTORY" } });
    expect(calls).toHaveLength(0);
  });
});

describe("createMrService.get", () => {
  test("fetches the MR and its approvals", async () => {
    const { transport, calls } = fakeTransport({
      "projects/:fullpath/merge_requests/7": rawMr,
      "projects/:fullpath/merge_requests/7/approvals": { approved: true, approved_by: [{ user: person }] },
    });
    const result = await createMrService(transport).get({ cwd: "/repo", iid: 7 });
    expect(result).toMatchObject({ ok: true, mr: { iid: 7, approvedBy: ["Alice"], description: "", pipelineStatus: null } });
    expect(calls.sort()).toEqual(["projects/:fullpath/merge_requests/7", "projects/:fullpath/merge_requests/7/approvals"]);
  });
});
