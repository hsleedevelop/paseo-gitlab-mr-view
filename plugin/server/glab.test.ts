import { describe, expect, test } from "vitest";
import { classifyGlabError, resolveGlabPath } from "./glab";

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
