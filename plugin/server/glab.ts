import { execCommand } from "@getpaseo/plugin/server";
import type { ErrorCode } from "../shared/contracts";
import { GitLabError, type GitLabTransport } from "./transport";

const FALLBACK_PATHS = ["/opt/homebrew/bin/glab", "/usr/local/bin/glab"];
const TIMEOUT_MS = 15_000;

export async function resolveGlabPath(deps: {
  which(cmd: string): Promise<string | null>;
  exists(path: string): Promise<boolean>;
}): Promise<string | null> {
  const found = await deps.which("glab");
  if (found) return found;
  for (const candidate of FALLBACK_PATHS) {
    if (await deps.exists(candidate)) return candidate;
  }
  return null;
}

export function classifyGlabError(err: {
  code?: string;
  killed?: boolean;
  signal?: string | null;
  stderr?: string;
}): ErrorCode {
  // glab's own path is resolved and checked before exec, so ENOENT here means the cwd is gone.
  if (err.code === "ENOENT") return "NO_DIRECTORY";
  if (err.killed) return "NETWORK";
  const s = err.stderr ?? "";
  if (/unable to expand placeholder|HTTP 404/.test(s)) return "NOT_GITLAB";
  if (/HTTP 40[13]/.test(s)) return "AUTH";
  if (/dial tcp|no such host|connection refused|timeout/i.test(s)) return "NETWORK";
  return "UNKNOWN";
}

export function classifyWriteError(err: Parameters<typeof classifyGlabError>[0]): ErrorCode {
  // A write that reached GitLab may have been applied: only a clear 4xx or a request that never left is a definite failure.
  if (err.killed) return "UNKNOWN_RESULT";
  const s = err.stderr ?? "";
  if (/HTTP 401/.test(s)) return "AUTH";
  if (/HTTP 403/.test(s)) return "FORBIDDEN";
  if (/HTTP 404/.test(s)) return "NOT_FOUND";
  if (/HTTP 4\d\d/.test(s)) return "UNKNOWN";
  if (/dial tcp|no such host|connection refused/i.test(s)) return "NETWORK";
  if (err.code === "ENOENT") return "NO_DIRECTORY";
  return "UNKNOWN_RESULT";
}

export function buildSendArgs(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  fields?: Record<string, string>,
  jsonFields?: Record<string, Record<string, unknown>>,
): string[] {
  const args = ["api", "--method", method, path];
  for (const [k, v] of Object.entries(fields ?? {})) args.push("--raw-field", `${k}=${v}`);
  for (const [k, v] of Object.entries(jsonFields ?? {})) args.push("--field", `${k}=${JSON.stringify(v)}`);
  return args;
}

const nodeDeps = {
  async which(cmd: string) {
    try {
      const { stdout } = await execCommand("which", [cmd], { timeout: 5_000 });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  },
  async exists(path: string) {
    try {
      await execCommand("test", ["-x", path], { timeout: 5_000 });
      return true;
    } catch {
      return false;
    }
  },
};

/** A non-JSON body from a write means the write already reached GitLab, so callers must not retry blindly. */
export function parseGlabJson(stdout: string, code: "UNKNOWN" | "UNKNOWN_RESULT"): unknown {
  try {
    return JSON.parse(stdout) as unknown;
  } catch {
    throw new GitLabError(code, "glab returned non-JSON output");
  }
}

export function createGlabTransport(): GitLabTransport {
  let glabPath: Promise<string | null> | undefined;
  async function run(
    args: string[],
    cwd: string,
    classify: (err: Parameters<typeof classifyGlabError>[0]) => ErrorCode,
  ): Promise<string> {
    glabPath ??= resolveGlabPath(nodeDeps);
    const bin = await glabPath;
    if (!bin) throw new GitLabError("GLAB_NOT_FOUND", "glab executable not found");
    try {
      const { stdout } = await execCommand(bin, args, { cwd, timeout: TIMEOUT_MS });
      return stdout;
    } catch (error) {
      const e = error as { code?: string; killed?: boolean; signal?: string | null; stderr?: string; message?: string };
      // Never use e.message: it embeds the command line, including user-written --raw-field text.
      const stderr = e.stderr?.trim() || "glab failed without output";
      throw new GitLabError(classify({ ...e, stderr }), stderr.trim());
    }
  }
  return {
    async get(path, cwd) {
      return parseGlabJson(await run(["api", path], cwd, classifyGlabError), "UNKNOWN");
    },
    async send(method, path, cwd, fields, jsonFields) {
      const stdout = await run(buildSendArgs(method, path, fields, jsonFields), cwd, classifyWriteError);
      return stdout.trim() === "" ? null : parseGlabJson(stdout, "UNKNOWN_RESULT");
    },
  };
}
