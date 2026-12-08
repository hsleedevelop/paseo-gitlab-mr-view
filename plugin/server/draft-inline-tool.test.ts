import { describe, expect, test } from "vitest";
import { createDraftInlineComment, draftInlineInputSchema, type GitRunner } from "./draft-inline-tool";
import { GitLabError, type GitLabTransport } from "./transport";

const refs = { base_sha: "b".repeat(40), start_sha: "s".repeat(40), head_sha: "h".repeat(40) };
const CWD = "/repo";
const BASE = "projects/:fullpath/merge_requests/626";

type Sent = { method: string; path: string; cwd: string; fields?: unknown; json?: unknown };

function setup(opts: { head?: string; diffCode?: number; mergeBase?: string; mergeBaseCode?: number; getThrows?: Error } = {}) {
  const sends: Sent[] = [];
  const gets: string[] = [];
  const gitCalls: string[][] = [];
  const transport: GitLabTransport = {
    async get(path) {
      gets.push(path);
      if (opts.getThrows) throw opts.getThrows;
      return { diff_refs: refs, target_branch: "develop" };
    },
    async send(method, path, cwd, fields, json) {
      sends.push({ method, path, cwd, fields, json });
      return { id: 1 };
    },
  };
  const git: GitRunner = async (args) => {
    gitCalls.push(args);
    if (args[0] === "rev-parse") return { code: 0, stdout: (opts.head ?? refs.head_sha) + "\n" };
    if (args[0] === "diff") return { code: opts.diffCode ?? 0, stdout: "" };
    if (args[0] === "merge-base") return { code: opts.mergeBaseCode ?? 0, stdout: (opts.mergeBase ?? refs.base_sha) + "\n" };
    return { code: 1, stdout: "" };
  };
  return { run: createDraftInlineComment({ transport, git }), sends, gets, gitCalls };
}

const ok = { path: "a.ts", newLine: 21, body: "@lee 확인\n😀", mode: "base" as const, baseRef: "origin/develop" };
const ctx = { cwd: CWD, iid: 626 };

describe("createDraftInlineComment", () => {
  test("creates the draft with a warning when mode is all and git checks pass", async () => {
    const t = setup();
    const r = await t.run({ ...ok, mode: "all" }, ctx);
    expect(r.isError).toBeUndefined();
    expect(r.text).toContain("참고: Diff 기준이 base가 아니었지만");
    expect(t.sends).toHaveLength(1);
  });
  test("no warning when mode is base", async () => {
    const t = setup();
    expect((await t.run(ok, ctx)).text).not.toContain("참고:");
  });
  test("still rejects a dirty file when mode is uncommitted", async () => {
    const t = setup({ diffCode: 1 });
    const r = await t.run({ ...ok, mode: "uncommitted" }, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("커밋 안 된 변경");
    expect(t.sends).toEqual([]);
  });
  test("rejects when HEAD differs from diff_refs.head_sha", async () => {
    const t = setup({ head: "x".repeat(40) });
    const r = await t.run(ok, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("MR head와 다릅니다");
    expect(t.sends).toEqual([]);
  });
  test("rejects when the file has uncommitted changes", async () => {
    const t = setup({ diffCode: 1 });
    const r = await t.run(ok, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("커밋 안 된 변경");
    expect(t.gitCalls).toContainEqual(["diff", "--quiet", "HEAD", "--", ":(top,literal)a.ts"]);
    expect(t.sends).toEqual([]);
  });
  test("rejects when merge-base differs from base_sha", async () => {
    const t = setup({ mergeBase: "z".repeat(40) });
    const r = await t.run(ok, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("기준 브랜치");
    expect(t.sends).toEqual([]);
  });
  test("falls back to origin/<target_branch> when baseRef is null", async () => {
    const t = setup();
    const r = await t.run({ ...ok, baseRef: null }, ctx);
    expect(r.isError).toBeUndefined();
    expect(t.gitCalls).toContainEqual(["merge-base", "HEAD", "origin/develop"]);
    expect(t.sends).toHaveLength(1);
  });
  test("fallback rejects when merge-base differs", async () => {
    const t = setup({ mergeBase: "z".repeat(40) });
    const r = await t.run({ ...ok, baseRef: undefined }, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("기준 브랜치");
    expect(t.sends).toEqual([]);
  });
  test("fallback rejects when the git call fails", async () => {
    const t = setup({ mergeBaseCode: 128 });
    const r = await t.run({ ...ok, baseRef: "" }, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toContain("origin/develop");
    expect(r.text).toContain("git fetch");
    expect(t.sends).toEqual([]);
  });
  test("rejects baseRef starting with -", async () => {
    const t = setup();
    const r = await t.run({ ...ok, baseRef: "--foo" }, ctx);
    expect(r.isError).toBe(true);
    expect(t.gitCalls.some((a) => a[0] === "merge-base")).toBe(false);
    expect(t.sends).toEqual([]);
  });
  test("rejects when neither newLine nor oldLine", async () => {
    const t = setup();
    const r = await t.run({ ...ok, newLine: undefined }, ctx);
    expect(r.isError).toBe(true);
    expect(t.gets).toEqual([]);
    expect(t.sends).toEqual([]);
  });
  test("posts a draft with position for an added line", async () => {
    const t = setup();
    const r = await t.run(ok, ctx);
    expect(r).toEqual({ text: "draft를 만들었습니다(아직 비공개). Paseo MR 리뷰 탭에서 게시하세요." });
    expect(t.sends).toEqual([
      {
        method: "POST",
        path: `${BASE}/draft_notes`,
        cwd: CWD,
        fields: { note: "@lee 확인\n😀" },
        json: {
          position: { position_type: "text", ...refs, new_path: "a.ts", old_path: "a.ts", new_line: 21 },
        },
      },
    ]);
    expect(Object.keys((t.sends[0].json as { position: object }).position)).not.toContain("old_line");
  });
  test("context line sends both lines", async () => {
    const t = setup();
    await t.run({ ...ok, oldLine: 20 }, ctx);
    const pos = (t.sends[0].json as { position: Record<string, unknown> }).position;
    expect(pos.new_line).toBe(21);
    expect(pos.old_line).toBe(20);
  });
  test("oldPath used for renamed files", async () => {
    const t = setup();
    await t.run({ ...ok, oldPath: "old.ts" }, ctx);
    const pos = (t.sends[0].json as { position: Record<string, unknown> }).position;
    expect(pos.new_path).toBe("a.ts");
    expect(pos.old_path).toBe("old.ts");
  });
  test("never calls discussions or notes endpoints", async () => {
    const t = setup();
    await t.run(ok, ctx);
    await t.run({ ...ok, oldLine: 3 }, ctx);
    expect(t.sends.length).toBeGreaterThan(0);
    for (const s of t.sends) expect(s.path.endsWith("/draft_notes")).toBe(true);
  });
  test("maps GitLabError to isError with code and truncated message", async () => {
    const t = setup({ getThrows: new GitLabError("AUTH", "x".repeat(400)) });
    const r = await t.run(ok, ctx);
    expect(r.isError).toBe(true);
    expect(r.text).toBe(`AUTH: ${"x".repeat(300)}`);
  });
});

describe("draftInlineInputSchema", () => {
  test("trims body and rejects empty", () => {
    expect(draftInlineInputSchema.safeParse({ ...ok, body: "  " }).success).toBe(false);
  });
});
