import { describe, expect, test } from "vitest";
import { buildSendArgs, classifyGlabError, classifyWriteError, parseGlabJson, resolveGlabPath } from "./glab";

describe("classifyGlabError", () => {
  test.each([
    [
      "unable to expand placeholder in path: not a git repository: fatal: not a git repository (or any of the parent directories): .git",
      "NOT_GITLAB",
    ],
    [
      "unable to expand placeholder in path: none of the git remotes configured for this repository point to a known GitLab host.",
      "NOT_GITLAB",
    ],
    ["unable to expand placeholder in path: no git remotes found.", "NOT_GITLAB"],
    ["glab: 404 Project Not Found (HTTP 404)", "NOT_GITLAB"],
    ["glab: 401 Unauthorized (HTTP 401)", "AUTH"],
    ["glab: 403 Forbidden (HTTP 403)", "AUTH"],
    ["dial tcp: lookup gitlab.example.com: no such host", "NETWORK"],
    ["connect: connection refused", "NETWORK"],
    ["something unexpected", "UNKNOWN"],
  ] as const)("stderr %j → %s", (stderr, code) => {
    expect(classifyGlabError({ stderr })).toBe(code);
  });

  test("ENOENT after glab was resolved means the workspace directory is gone", () => {
    expect(classifyGlabError({ code: "ENOENT" })).toBe("NO_DIRECTORY");
  });

  test("a killed (timed out) process is NETWORK", () => {
    expect(classifyGlabError({ killed: true, signal: "SIGTERM" })).toBe("NETWORK");
  });
});

describe("resolveGlabPath", () => {
  const deps = (which: string | null, existing: string[]) => ({
    which: async () => which,
    exists: async (p: string) => existing.includes(p),
  });

  test("prefers the PATH lookup", async () => {
    expect(await resolveGlabPath(deps("/x/glab", ["/opt/homebrew/bin/glab"]))).toBe("/x/glab");
  });

  test("falls back to the Homebrew location", async () => {
    expect(await resolveGlabPath(deps(null, ["/opt/homebrew/bin/glab"]))).toBe("/opt/homebrew/bin/glab");
  });

  test("falls back to /usr/local/bin", async () => {
    expect(await resolveGlabPath(deps(null, ["/usr/local/bin/glab"]))).toBe("/usr/local/bin/glab");
  });

  test("returns null when glab is nowhere", async () => {
    expect(await resolveGlabPath(deps(null, []))).toBeNull();
  });
});

describe("buildSendArgs", () => {
  test("passes body verbatim via --raw-field", () => {
    const args = buildSendArgs("POST", "x/notes", { body: "@alice a=b\n😀" });
    expect(args).toEqual(["api", "--method", "POST", "x/notes", "--raw-field", "body=@alice a=b\n😀"]);
    expect(args).not.toContain("--field");
  });

  test("without fields", () => {
    expect(buildSendArgs("POST", "x/approve")).toEqual(["api", "--method", "POST", "x/approve"]);
  });

  test("adds json fields with --field", () => {
    expect(buildSendArgs("POST", "x", { note: "@a\nb" }, { position: { new_line: 3 } })).toEqual([
      "api", "--method", "POST", "x", "--raw-field", "note=@a\nb", "--field", 'position={"new_line":3}',
    ]);
  });

  test("supports DELETE", () => {
    expect(buildSendArgs("DELETE", "x/draft_notes/9")).toEqual(["api", "--method", "DELETE", "x/draft_notes/9"]);
  });
});

describe("classifyWriteError", () => {
  test.each([
    [{ killed: true }, "UNKNOWN_RESULT"],
    [{ stderr: "glab: 403 Forbidden (HTTP 403)" }, "FORBIDDEN"],
    [{ stderr: "glab: 404 Not Found (HTTP 404)" }, "NOT_FOUND"],
    [{ stderr: "glab: 401 Unauthorized (HTTP 401)" }, "AUTH"],
    [{ stderr: "dial tcp: lookup gitlab: no such host" }, "NETWORK"],
    [{ stderr: "dial tcp: lookup x: no such host" }, "NETWORK"],
    [{ stderr: "glab: 502 Bad Gateway (HTTP 502)" }, "UNKNOWN_RESULT"],
    [{ stderr: "read tcp 1.2.3.4:443: i/o timeout" }, "UNKNOWN_RESULT"],
    [{ stderr: "read: connection reset by peer" }, "UNKNOWN_RESULT"],
    [{ stderr: "something unexpected" }, "UNKNOWN_RESULT"],
    [{ stderr: "glab: 422 Unprocessable (HTTP 422)" }, "UNKNOWN"],
    [{ stderr: "glab: 409 Conflict (HTTP 409)" }, "UNKNOWN"],
    [{ code: "ENOENT" }, "NO_DIRECTORY"],
  ] as const)("%j -> %s", (err, code) => {
    expect(classifyWriteError(err)).toBe(code);
  });
});

describe("parseGlabJson", () => {
  test("non-JSON write body is UNKNOWN_RESULT, read body is UNKNOWN", () => {
    expect(() => parseGlabJson("ok", "UNKNOWN_RESULT")).toThrowError(expect.objectContaining({ code: "UNKNOWN_RESULT" }));
    expect(() => parseGlabJson("ok", "UNKNOWN")).toThrowError(expect.objectContaining({ code: "UNKNOWN" }));
    expect(parseGlabJson('{"a":1}', "UNKNOWN")).toEqual({ a: 1 });
  });
});
