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

export function createGlabTransport(): GitLabTransport {
  let glabPath: Promise<string | null> | undefined;
  return {
    async get(path, cwd) {
      glabPath ??= resolveGlabPath(nodeDeps);
      const bin = await glabPath;
      if (!bin) throw new GitLabError("GLAB_NOT_FOUND", "glab executable not found");
      let stdout: string;
      try {
        ({ stdout } = await execCommand(bin, ["api", path], { cwd, timeout: TIMEOUT_MS }));
      } catch (error) {
        const e = error as { code?: string; killed?: boolean; signal?: string | null; stderr?: string; message?: string };
        const stderr = e.stderr || e.message || String(error);
        throw new GitLabError(classifyGlabError({ ...e, stderr }), stderr.trim());
      }
      try {
        return JSON.parse(stdout) as unknown;
      } catch {
        throw new GitLabError("UNKNOWN", "glab returned non-JSON output");
      }
    },
  };
}
