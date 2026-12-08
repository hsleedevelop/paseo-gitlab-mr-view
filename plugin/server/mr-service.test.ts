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
  const sends: string[] = [];
  const transport: GitLabTransport = {
    async send(method, path, _cwd, fields) {
      sends.push(`${method} ${path} ${JSON.stringify(fields ?? {})}`);
      const key = `${method} ${path}`;
      if (key in routes && routes[key] instanceof Error) throw routes[key];
      return {};
    },
    async get(path) {
      calls.push(path);
      if (!(path in routes)) throw new Error(`unexpected path ${path}`);
      const value = routes[path];
      if (value instanceof Error) throw value;
      return value;
    },
  };
  return { transport, calls, sends };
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
      "projects/:fullpath/merge_requests/7/approvals": { approved: true, approved_by: [{ user: person }], user_has_approved: false, user_can_approve: true },
    });
    const result = await createMrService(transport).get({ cwd: "/repo", iid: 7 });
    expect(result).toMatchObject({ ok: true, mr: { iid: 7, approvedBy: ["Alice"], description: "", pipelineStatus: null } });
    expect(calls.sort()).toEqual(["projects/:fullpath/merge_requests/7", "projects/:fullpath/merge_requests/7/approvals"]);
  });
});

const M = "projects/:fullpath/merge_requests/7";
const rawDiscussion = (id: string) => ({
  id,
  notes: [{ id: 1, type: null, system: false, author: person, created_at: "2026-12-01T00:00:00Z", body: "hi", resolvable: false }],
});
const discussionRoutes = (pages: Record<number, unknown[]>) =>
  Object.fromEntries([[M, rawMr], ...Object.entries(pages).map(([n, v]) => [`${M}/discussions?per_page=100&page=${n}`, v])]);
const many = (n: number) => Array.from({ length: n }, (_, i) => rawDiscussion(`d${i}`));

describe("createMrService.discussions", () => {
  test("discussions paginates until a short page", async () => {
    const { transport, calls } = fakeTransport(discussionRoutes({ 1: many(100), 2: many(3) }));
    const result = await createMrService(transport).discussions({ cwd: "/repo", iid: 7 });
    expect(result.ok && result.threads).toHaveLength(103);
    expect(calls).not.toContain(`${M}/discussions?per_page=100&page=3`);
  });

  test("discussions stops at 10 pages", async () => {
    const pages = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, many(100)]));
    const { transport, calls } = fakeTransport(discussionRoutes(pages));
    await createMrService(transport).discussions({ cwd: "/repo", iid: 7 });
    expect(calls.filter((c) => c.includes("/discussions?"))).toHaveLength(10);
  });
});

describe("createMrService writes", () => {
  const svc = () => fakeTransport({});
  test("reply posts body to the discussion notes path", async () => {
    const { transport, sends } = svc();
    expect(await createMrService(transport).reply({ cwd: "/repo", iid: 7, discussionId: "abc", body: "x" })).toEqual({ ok: true });
    expect(sends).toEqual([`POST ${M}/discussions/abc/notes {"body":"x"}`]);
  });
  test("comment posts to discussions", async () => {
    const { transport, sends } = svc();
    await createMrService(transport).comment({ cwd: "/repo", iid: 7, body: "x" });
    expect(sends).toEqual([`POST ${M}/discussions {"body":"x"}`]);
  });
  test("resolve sends resolved=false", async () => {
    const { transport, sends } = svc();
    await createMrService(transport).resolve({ cwd: "/repo", iid: 7, discussionId: "abc", resolved: false });
    expect(sends).toEqual([`PUT ${M}/discussions/abc {"resolved":"false"}`]);
  });
  test("approve false calls unapprove", async () => {
    const { transport, sends } = svc();
    await createMrService(transport).approve({ cwd: "/repo", iid: 7, approve: false });
    expect(sends).toEqual([`POST ${M}/unapprove {}`]);
  });
  test("write maps GitLabError(FORBIDDEN) to {ok:false}", async () => {
    const { transport } = fakeTransport({ [`POST ${M}/approve`]: new GitLabError("FORBIDDEN", "no") });
    expect(await createMrService(transport).approve({ cwd: "/repo", iid: 7, approve: true })).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", message: "no" },
    });
  });
  test("writes need a directory", async () => {
    const { transport, sends } = svc();
    const r = await createMrService(transport).comment({ cwd: "", iid: 7, body: "x" });
    expect(r).toMatchObject({ ok: false, error: { code: "NO_DIRECTORY" } });
    expect(sends).toHaveLength(0);
  });
  test("drafts GETs draft_notes and maps them", async () => {
    const { transport, calls } = fakeTransport({
      [`${M}/draft_notes`]: [{ id: 9, note: "hi", discussion_id: null, position: { new_path: "a.ts", new_line: 3 } }],
    });
    const r = await createMrService(transport).drafts({ cwd: "/repo", iid: 7 });
    expect(calls).toEqual([`${M}/draft_notes`]);
    expect(r).toEqual({ ok: true, drafts: [{ id: 9, body: "hi", position: { path: "a.ts", line: 3, side: "new" }, discussionId: null }] });
  });
  test("drafts maps GitLabError and needs a directory", async () => {
    const { transport, calls } = fakeTransport({ [`${M}/draft_notes`]: new GitLabError("FORBIDDEN", "no") });
    const s = createMrService(transport);
    expect(await s.drafts({ cwd: "/repo", iid: 7 })).toEqual({ ok: false, error: { code: "FORBIDDEN", message: "no" } });
    expect(await s.drafts({ cwd: "", iid: 7 })).toMatchObject({ ok: false, error: { code: "NO_DIRECTORY" } });
    expect(calls).toHaveLength(1);
  });
  test("draftDelete sends DELETE", async () => {
    const { transport, sends } = svc();
    expect(await createMrService(transport).draftDelete({ cwd: "/repo", iid: 7, draftId: 9 })).toEqual({ ok: true });
    expect(sends).toEqual([`DELETE ${M}/draft_notes/9 {}`]);
  });
  test("draftsPublish sends bulk_publish; FORBIDDEN and empty cwd handled", async () => {
    const { transport, sends } = svc();
    const s = createMrService(transport);
    expect(await s.draftsPublish({ cwd: "/repo", iid: 7 })).toEqual({ ok: true });
    expect(sends).toEqual([`POST ${M}/draft_notes/bulk_publish {}`]);
    expect(await s.draftsPublish({ cwd: "", iid: 7 })).toMatchObject({ ok: false, error: { code: "NO_DIRECTORY" } });
    expect(sends).toHaveLength(1);
    const f = fakeTransport({ [`POST ${M}/draft_notes/bulk_publish`]: new GitLabError("FORBIDDEN", "no") });
    expect(await createMrService(f.transport).draftsPublish({ cwd: "/repo", iid: 7 })).toMatchObject({ ok: false });
  });
});
