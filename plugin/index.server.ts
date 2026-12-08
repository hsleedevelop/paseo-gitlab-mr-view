import { execCommand, type PluginServerContext } from "@getpaseo/plugin/server";
import { createAgentToolHook, HOOK_TIMEOUT_MS, readIidFromMetadata } from "./server/agent-tool-hook";
import { createDraftInlineComment, createDraftInlineTool, type GitRunner } from "./server/draft-inline-tool";
import { createGlabTransport } from "./server/glab";
import { createMrService } from "./server/mr-service";
import {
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
} from "./shared/contracts";

const runGit: GitRunner = async (args, cwd) => {
  try {
    const { stdout } = await execCommand("git", args, { cwd, timeout: 15_000 });
    return { code: 0, stdout };
  } catch (err) {
    const e = err as { code?: unknown; stdout?: unknown };
    // A non-zero exit carries a numeric code; anything else (e.g. ENOENT) is a real failure.
    if (typeof e.code === "number") return { code: e.code, stdout: typeof e.stdout === "string" ? e.stdout : "" };
    throw err;
  }
};

export default function contribute(server: PluginServerContext) {
  const transport = createGlabTransport();
  const svc = createMrService(transport);
  const core = createDraftInlineComment({ transport, git: runGit });
  server.addHook(
    "agent.open.before",
    createAgentToolHook({
      readIid: readIidFromMetadata,
      makeTool: (iid) => createDraftInlineTool(core, iid),
      timeoutMs: HOOK_TIMEOUT_MS,
    }),
  );
  server.handle(mrListRpc, svc.list);
  server.handle(mrGetRpc, svc.get);
  server.handle(mrDiscussionsRpc, svc.discussions);
  server.handle(mrReplyRpc, svc.reply);
  server.handle(mrCommentRpc, svc.comment);
  server.handle(mrResolveRpc, svc.resolve);
  server.handle(mrApproveRpc, svc.approve);
  server.handle(mrDraftsRpc, svc.drafts);
  server.handle(mrDraftDeleteRpc, svc.draftDelete);
  server.handle(mrDraftsPublishRpc, svc.draftsPublish);
  return () => {};
}
