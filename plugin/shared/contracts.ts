import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const errorCodeSchema = z.enum(["NO_DIRECTORY", "NOT_GITLAB", "GLAB_NOT_FOUND", "AUTH", "NETWORK", "UNKNOWN", "UNKNOWN_RESULT", "FORBIDDEN", "NOT_FOUND"]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const mrErrorSchema = z.object({ code: errorCodeSchema, message: z.string() });
export type MrError = z.infer<typeof mrErrorSchema>;

export const mrSummarySchema = z.object({
  iid: z.number(),
  title: z.string(),
  draft: z.boolean(),
  authorName: z.string(),
  updatedAt: z.string(),
  sourceBranch: z.string(),
  webUrl: z.string(),
});
export type MrSummary = z.infer<typeof mrSummarySchema>;

export const mrDetailSchema = z.object({
  iid: z.number(),
  title: z.string(),
  state: z.enum(["opened", "closed", "locked", "merged"]),
  draft: z.boolean(),
  authorName: z.string(),
  authorUsername: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  sourceBranch: z.string(),
  targetBranch: z.string(),
  pipelineStatus: z.string().nullable(),
  approved: z.boolean(),
  approvedBy: z.array(z.string()),
  userHasApproved: z.boolean(),
  userCanApprove: z.boolean(),
  labels: z.array(z.string()),
  assignees: z.array(z.string()),
  reviewers: z.array(z.string()),
  description: z.string(),
  webUrl: z.string(),
});
export type MrDetail = z.infer<typeof mrDetailSchema>;

export function approveAction(
  mr: Pick<MrDetail, "state" | "userHasApproved" | "userCanApprove">,
): "approve" | "unapprove" | null {
  if (mr.state !== "opened") return null;
  if (mr.userHasApproved) return "unapprove";
  return mr.userCanApprove ? "approve" : null;
}

export const threadNoteSchema = z.object({
  id: z.number(),
  authorName: z.string(),
  authorUsername: z.string(),
  createdAt: z.string(),
  body: z.string(),
});
export type ThreadNote = z.infer<typeof threadNoteSchema>;

export const threadSchema = z.object({
  id: z.string(),
  kind: z.enum(["inline", "general"]),
  position: z.object({ path: z.string(), line: z.number().nullable(), side: z.enum(["new", "old"]) }).nullable(),
  resolvable: z.boolean(),
  resolved: z.boolean(),
  notes: z.array(threadNoteSchema),
  webUrl: z.string(),
});
export type Thread = z.infer<typeof threadSchema>;

export const draftNoteSchema = z.object({
  id: z.number(),
  body: z.string(),
  position: z.object({ path: z.string(), line: z.number().nullable(), side: z.enum(["new", "old"]) }).nullable(),
  discussionId: z.string().nullable(),
});
export type DraftNote = z.infer<typeof draftNoteSchema>;

export const filterSchema = z.enum(["all", "mine", "review"]);
export type Filter = z.infer<typeof filterSchema>;

const failure = z.object({ ok: z.literal(false), error: mrErrorSchema });

export const mrListRpc = defineRpc({
  name: "mr.list",
  input: z.object({ cwd: z.string(), filter: filterSchema }),
  output: z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), projectPath: z.string(), items: z.array(mrSummarySchema) }),
    failure,
  ]),
});
export type MrListResult = z.infer<typeof mrListRpc.output>;

export const mrGetRpc = defineRpc({
  name: "mr.get",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive() }),
  output: z.discriminatedUnion("ok", [z.object({ ok: z.literal(true), mr: mrDetailSchema }), failure]),
});
export type MrGetResult = z.infer<typeof mrGetRpc.output>;

const writeResult = z.discriminatedUnion("ok", [z.object({ ok: z.literal(true) }), failure]);
const body = z.string().trim().min(1);
export type WriteResult = z.infer<typeof writeResult>;

export const mrDiscussionsRpc = defineRpc({
  name: "mr.discussions",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive() }),
  output: z.discriminatedUnion("ok", [z.object({ ok: z.literal(true), threads: z.array(threadSchema) }), failure]),
});
export type MrDiscussionsResult = z.infer<typeof mrDiscussionsRpc.output>;

export const mrReplyRpc = defineRpc({
  name: "mr.reply",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive(), discussionId: z.string().regex(/^[0-9a-f]+$/), body }),
  output: writeResult,
});

export const mrCommentRpc = defineRpc({
  name: "mr.comment",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive(), body }),
  output: writeResult,
});

export const mrResolveRpc = defineRpc({
  name: "mr.resolve",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive(), discussionId: z.string().regex(/^[0-9a-f]+$/), resolved: z.boolean() }),
  output: writeResult,
});

export const mrApproveRpc = defineRpc({
  name: "mr.approve",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive(), approve: z.boolean() }),
  output: writeResult,
});

export const mrDraftsRpc = defineRpc({
  name: "mr.drafts",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive() }),
  output: z.discriminatedUnion("ok", [z.object({ ok: z.literal(true), drafts: z.array(draftNoteSchema) }), failure]),
});
export type MrDraftsResult = z.infer<typeof mrDraftsRpc.output>;

export const mrDraftDeleteRpc = defineRpc({
  name: "mr.draft-delete",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive(), draftId: z.number().int().positive() }),
  output: writeResult,
});

export const mrDraftsPublishRpc = defineRpc({
  name: "mr.drafts-publish",
  input: z.object({ cwd: z.string(), iid: z.number().int().positive() }),
  output: writeResult,
});
