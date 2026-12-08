import { type AgentToolDefinition, type AgentToolResult, defineAgentTool } from "@getpaseo/plugin/server";
import { z } from "zod";
import { GitLabError, type GitLabTransport } from "./transport";

export type GitRunner = (args: string[], cwd: string) => Promise<{ code: number; stdout: string }>;

export const draftInlineInputSchema = z.object({
  path: z.string().min(1),
  oldPath: z.string().optional().describe("Only for renamed files"),
  newLine: z.number().int().positive().optional(),
  oldLine: z.number().int().positive().optional(),
  body: z.string().trim().min(1),
  mode: z.enum(["uncommitted", "base", "all"]),
  baseRef: z.string().nullable().optional(),
});
export type DraftInlineInput = z.infer<typeof draftInlineInputSchema>;

const fail = (text: string): AgentToolResult => ({ isError: true, text });

export function createDraftInlineComment(deps: { transport: GitLabTransport; git: GitRunner }) {
  return async (input: DraftInlineInput, ctx: { cwd: string; iid: number }): Promise<AgentToolResult> => {
    const { cwd, iid } = ctx;
    try {
      if (input.newLine === undefined && input.oldLine === undefined) {
        return fail("newLine 또는 oldLine 중 하나 이상이 필요합니다. 아무것도 만들지 않았습니다.");
      }
      const base = `projects/:fullpath/merge_requests/${iid}`;
      const mr = (await deps.transport.get(base, cwd)) as { diff_refs?: Record<string, string>; target_branch?: string } | null;
      const refs = mr?.diff_refs;
      if (!refs?.head_sha || !refs.base_sha || !refs.start_sha) {
        return fail(`MR !${iid}의 diff_refs를 읽지 못했습니다. 아무것도 만들지 않았습니다.`);
      }
      const head = await deps.git(["rev-parse", "HEAD"], cwd);
      if (head.code !== 0 || head.stdout.trim() !== refs.head_sha) {
        return fail("로컬이 MR head와 다릅니다. pull 또는 push 후 다시 시도하세요. 아무것도 만들지 않았습니다.");
      }
      const dirty = await deps.git(["diff", "--quiet", "HEAD", "--", `:(top,literal)${input.path}`], cwd);
      if (dirty.code !== 0) {
        return fail("이 파일에 커밋 안 된 변경이 있어 줄이 다를 수 있습니다. 아무것도 만들지 않았습니다.");
      }
      const explicitRef = input.baseRef ? input.baseRef : null;
      if (explicitRef?.startsWith("-")) {
        return fail("baseRef가 올바르지 않습니다. 아무것도 만들지 않았습니다.");
      }
      const target = mr?.target_branch;
      const ref = explicitRef ?? (target ? `origin/${target}` : null);
      if (!ref) {
        return fail("MR 대상 브랜치를 알 수 없어 줄 위치를 확인할 수 없습니다. 아무것도 만들지 않았습니다.");
      }
      const mb = await deps.git(["merge-base", "HEAD", ref], cwd);
      if (mb.code !== 0) {
        if (explicitRef) {
          return fail("Diff 기준 브랜치가 MR 대상과 다릅니다. 기준을 MR 대상 브랜치로 바꿔 다시 코멘트하세요. 아무것도 만들지 않았습니다.");
        }
        return fail(`MR 대상 브랜치(${ref})를 찾지 못해 줄 위치를 확인할 수 없습니다. git fetch 후 다시 시도하세요. 아무것도 만들지 않았습니다.`);
      }
      if (mb.stdout.trim() !== refs.base_sha) {
        return fail("Diff 기준 브랜치가 MR 대상과 다릅니다. 기준을 MR 대상 브랜치로 바꿔 다시 코멘트하세요. 아무것도 만들지 않았습니다.");
      }
      const position: Record<string, unknown> = {
        position_type: "text",
        base_sha: refs.base_sha,
        start_sha: refs.start_sha,
        head_sha: refs.head_sha,
        new_path: input.path,
        old_path: input.oldPath ?? input.path,
      };
      if (input.newLine !== undefined) position.new_line = input.newLine;
      if (input.oldLine !== undefined) position.old_line = input.oldLine;
      await deps.transport.send("POST", `${base}/draft_notes`, cwd, { note: input.body }, { position });
      const note = input.mode === "base" ? "" : " (참고: Diff 기준이 base가 아니었지만 로컬이 MR과 일치해 그대로 만들었습니다.)";
      return { text: `draft를 만들었습니다(아직 비공개). Paseo MR 리뷰 탭에서 게시하세요.${note}` };
    } catch (err) {
      if (err instanceof GitLabError) return fail(`${err.code}: ${err.message.slice(0, 300)}`);
      return fail(`UNKNOWN: ${(err instanceof Error ? err.message : String(err)).slice(0, 300)}`);
    }
  };
}

const DESCRIPTION = [
  "Create ONE private GitLab draft inline comment on this workspace's merge request.",
  "Use ONLY when the user explicitly asks to post review comments to GitLab; otherwise a Paseo diff comment is just an instruction to you.",
  "Copy the user's comment body verbatim; do not rephrase or add context.",
  "Creates a private draft; the user publishes it from the Paseo MR review tab.",
  "Map the Paseo review comment: path = filePath; added line (type add) -> newLine = lineNumber;",
  "removed line (type remove) -> oldLine = lineNumber; unchanged context line -> pass BOTH oldLine and newLine from context.targetLine.",
  "Also pass mode and baseRef from the review attachment unchanged; a non-base mode is allowed (the local git state is verified against the MR anyway, and a note is added to the result).",
  "Call once per comment.",
  "On any error, report it to the user and do not retry.",
].join(" ");

export function createDraftInlineTool(
  core: ReturnType<typeof createDraftInlineComment>,
  iid: number,
): AgentToolDefinition {
  return defineAgentTool({
    name: "gitlab_mr_draft_inline_comment",
    title: "GitLab MR draft inline comment",
    description: DESCRIPTION,
    input: draftInlineInputSchema,
    execute: (input, { agent }) => core(input, { cwd: agent.cwd, iid }),
  });
}
