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
  /** `fields` use --raw-field (verbatim values); `jsonFields` use --field with JSON.stringify. An empty response body resolves to null. */
  send(
    method: "POST" | "PUT" | "DELETE",
    path: string,
    cwd: string,
    fields?: Record<string, string>,
    jsonFields?: Record<string, Record<string, unknown>>,
  ): Promise<unknown>;
}
