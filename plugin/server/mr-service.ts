import type { RpcInput } from "@getpaseo/plugin";
import type {
  Filter,
  MrDraftsResult,
  MrDiscussionsResult,
  MrError,
  MrGetResult,
  MrListResult,
  WriteResult,
  mrApproveRpc,
  mrCommentRpc,
  mrDiscussionsRpc,
  mrDraftDeleteRpc,
  mrDraftsPublishRpc,
  mrDraftsRpc,
  mrGetRpc,
  mrListRpc,
  mrReplyRpc,
  mrResolveRpc,
} from "../shared/contracts";
import { toDetail, toDrafts, toHttps, toSummary, toThreads } from "./mappers";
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

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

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

  const mrBase = (iid: number) => `projects/:fullpath/merge_requests/${iid}`;
  const write = async (
    cwd: string,
    method: "POST" | "PUT" | "DELETE",
    path: string,
    fields?: Record<string, string>,
  ): Promise<WriteResult> => {
    if (!cwd) return noDirectory;
    try {
      await t.send(method, path, cwd, fields);
      return { ok: true };
    } catch (error) {
      return toError(error);
    }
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

    async discussions({ cwd, iid }: RpcInput<typeof mrDiscussionsRpc>): Promise<MrDiscussionsResult> {
      if (!cwd) return noDirectory;
      try {
        const base = `projects/:fullpath/merge_requests/${iid}`;
        const fetchPages = async () => {
          const pages: unknown[] = [];
          for (let n = 1; n <= MAX_PAGES; n++) {
            const page = (await t.get(`${base}/discussions?per_page=${PAGE_SIZE}&page=${n}`, cwd)) as unknown[];
            pages.push(...page);
            if (page.length < PAGE_SIZE) break;
          }
          return pages;
        };
        const [mr, raw] = await Promise.all([t.get(base, cwd), fetchPages()]);
        return { ok: true, threads: toThreads(raw, toHttps((mr as { web_url: string }).web_url)) };
      } catch (error) {
        return toError(error);
      }
    },

    async drafts({ cwd, iid }: RpcInput<typeof mrDraftsRpc>): Promise<MrDraftsResult> {
      if (!cwd) return noDirectory;
      try {
        return { ok: true, drafts: toDrafts(await t.get(`${mrBase(iid)}/draft_notes`, cwd)) };
      } catch (error) {
        return toError(error);
      }
    },

    draftDelete: ({ cwd, iid, draftId }: RpcInput<typeof mrDraftDeleteRpc>) =>
      write(cwd, "DELETE", `${mrBase(iid)}/draft_notes/${draftId}`),

    draftsPublish: ({ cwd, iid }: RpcInput<typeof mrDraftsPublishRpc>) =>
      write(cwd, "POST", `${mrBase(iid)}/draft_notes/bulk_publish`),

    reply: ({ cwd, iid, discussionId, body }: RpcInput<typeof mrReplyRpc>) =>
      write(cwd, "POST", `${mrBase(iid)}/discussions/${discussionId}/notes`, { body }),

    comment: ({ cwd, iid, body }: RpcInput<typeof mrCommentRpc>) => write(cwd, "POST", `${mrBase(iid)}/discussions`, { body }),

    resolve: ({ cwd, iid, discussionId, resolved }: RpcInput<typeof mrResolveRpc>) =>
      write(cwd, "PUT", `${mrBase(iid)}/discussions/${discussionId}`, { resolved: String(resolved) }),

    approve: ({ cwd, iid, approve }: RpcInput<typeof mrApproveRpc>) =>
      write(cwd, "POST", `${mrBase(iid)}/${approve ? "approve" : "unapprove"}`),
  };
}
