import { z } from "zod";
import type { MrDetail, MrSummary } from "../shared/contracts";

const person = z.object({ name: z.string(), username: z.string() });

const rawSummary = z.object({
  iid: z.number(),
  title: z.string(),
  draft: z.boolean(),
  author: person,
  updated_at: z.string(),
  source_branch: z.string(),
  web_url: z.string(),
});

const rawDetail = rawSummary.extend({
  state: z.enum(["opened", "closed", "locked", "merged"]),
  created_at: z.string(),
  target_branch: z.string(),
  description: z.string().nullable().optional(),
  labels: z.array(z.string()),
  assignees: z.array(person),
  reviewers: z.array(person),
  head_pipeline: z.object({ status: z.string() }).nullable().optional(),
});

const rawApprovals = z.object({
  approved: z.boolean(),
  approved_by: z.array(z.object({ user: person })),
});

export function toSummary(raw: unknown): MrSummary {
  const mr = rawSummary.parse(raw);
  return {
    iid: mr.iid,
    title: mr.title,
    draft: mr.draft,
    authorName: mr.author.name,
    updatedAt: mr.updated_at,
    sourceBranch: mr.source_branch,
    // glab talks to the API over https; GitLab may still report its external_url as http.
    webUrl: mr.web_url.replace(/^http:\/\//, "https://"),
  };
}

export function toDetail(rawMr: unknown, rawApproval: unknown): MrDetail {
  const mr = rawDetail.parse(rawMr);
  const approvals = rawApprovals.parse(rawApproval);
  return {
    ...toSummary(mr),
    state: mr.state,
    authorUsername: mr.author.username,
    createdAt: mr.created_at,
    targetBranch: mr.target_branch,
    pipelineStatus: mr.head_pipeline?.status ?? null,
    approved: approvals.approved,
    approvedBy: approvals.approved_by.map((a) => a.user.name),
    labels: mr.labels,
    assignees: mr.assignees.map((p) => p.name),
    reviewers: mr.reviewers.map((p) => p.name),
    description: mr.description ?? "",
  };
}
