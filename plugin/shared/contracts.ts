import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

export const errorCodeSchema = z.enum(["NO_DIRECTORY", "NOT_GITLAB", "GLAB_NOT_FOUND", "AUTH", "NETWORK", "UNKNOWN"]);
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
  labels: z.array(z.string()),
  assignees: z.array(z.string()),
  reviewers: z.array(z.string()),
  description: z.string(),
  webUrl: z.string(),
});
export type MrDetail = z.infer<typeof mrDetailSchema>;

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
