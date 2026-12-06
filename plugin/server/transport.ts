import type { ErrorCode } from "../shared/contracts";

export class GitLabError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "GitLabError";
  }
}

/** `path` may contain glab's `:fullpath` placeholder. Failures always throw GitLabError. */
export interface GitLabTransport {
  get(path: string, cwd: string): Promise<unknown>;
}
