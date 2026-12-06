import type { RpcInput } from "@getpaseo/plugin";
import type { Filter, MrError, MrGetResult, MrListResult, mrGetRpc, mrListRpc } from "../shared/contracts";
import { toDetail, toSummary } from "./mappers";
import { GitLabError, type GitLabTransport } from "./transport";

const LIST_BASE = "projects/:fullpath/merge_requests?state=opened&per_page=50&order_by=updated_at";

export function buildListPath(filter: Filter, me: string): string {
  if (filter === "mine") return `${LIST_BASE}&scope=created_by_me`;
  if (filter === "review") return `${LIST_BASE}&reviewer_username=${encodeURIComponent(me)}`;
  return LIST_BASE;
}

function toError(error: unknown): { ok: false; error: MrError } {
  if (error instanceof GitLabError) return { ok: false, error: { code: error.code, message: error.message } };
  return { ok: false, error: { code: "UNKNOWN", message: error instanceof Error ? error.message : String(error) } };
}

const noDirectory = { ok: false, error: { code: "NO_DIRECTORY", message: "This workspace has no directory" } } as const;

export function createMrService(t: GitLabTransport) {
  let me: Promise<string> | undefined;
  const currentUser = (cwd: string) => {
    me ??= t.get("user", cwd).then(
      (u) => (u as { username: string }).username,
      (error) => {
        me = undefined;
        throw error;
      },
    );
    return me;
  };

  return {
    async list({ cwd, filter }: RpcInput<typeof mrListRpc>): Promise<MrListResult> {
      if (!cwd) return noDirectory;
      try {
        // Only the review filter needs the username; the other filters fetch everything at once.
        const listPath = filter === "review" ? currentUser(cwd).then((me) => buildListPath(filter, me)) : buildListPath(filter, "");
        const [project, items] = await Promise.all([
          t.get("projects/:fullpath", cwd),
          Promise.resolve(listPath).then((path) => t.get(path, cwd) as Promise<unknown[]>),
        ]);
        return {
          ok: true,
          projectPath: (project as { path_with_namespace: string }).path_with_namespace,
          items: items.map(toSummary),
        };
      } catch (error) {
        return toError(error);
      }
    },

    async get({ cwd, iid }: RpcInput<typeof mrGetRpc>): Promise<MrGetResult> {
      if (!cwd) return noDirectory;
      try {
        const base = `projects/:fullpath/merge_requests/${iid}`;
        const [mr, approvals] = await Promise.all([t.get(base, cwd), t.get(`${base}/approvals`, cwd)]);
        return { ok: true, mr: toDetail(mr, approvals) };
      } catch (error) {
        return toError(error);
      }
    },
  };
}
