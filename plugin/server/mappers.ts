import { z } from "zod";
import type { DraftNote, MrDetail, MrSummary, Thread } from "../shared/contracts";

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
  user_has_approved: z.boolean(),
  user_can_approve: z.boolean(),
});

const rawPosition = z
  .object({
    new_path: z.string().nullable().optional(),
    new_line: z.number().nullable().optional(),
    old_path: z.string().nullable().optional(),
    old_line: z.number().nullable().optional(),
  })
  .nullable()
  .optional();

const rawDraft = z.object({
  id: z.number(),
  note: z.string(),
  discussion_id: z.string().nullable().optional(),
  position: rawPosition,
});

const rawNote = z.object({
  id: z.number(),
  type: z.string().nullable().optional(),
  system: z.boolean(),
  resolvable: z.boolean(),
  resolved: z.boolean().optional(),
  author: person,
  body: z.string(),
  created_at: z.string(),
  position: rawPosition,
});

type RawPosition = z.infer<typeof rawPosition>;

// Prefer the new side when a new_line exists, otherwise fall back to the old side.
function choosePosition(pos: RawPosition): { path: string; line: number | null; side: "new" | "old" } | null {
  if (!pos) return null;
  const useNew = pos.new_line != null;
  const path = (useNew ? pos.new_path : pos.old_path) ?? pos.new_path ?? pos.old_path;
  return path ? { path, line: (useNew ? pos.new_line : pos.old_line) ?? null, side: useNew ? "new" : "old" } : null;
}

const rawDiscussion = z.object({ id: z.string(), notes: z.array(rawNote) });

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
    webUrl: toHttps(mr.web_url),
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
    userHasApproved: approvals.user_has_approved,
    userCanApprove: approvals.user_can_approve,
    labels: mr.labels,
    assignees: mr.assignees.map((p) => p.name),
    reviewers: mr.reviewers.map((p) => p.name),
    description: mr.description ?? "",
  };
}

export function toHttps(url: string): string {
  return url.replace(/^http:\/\//, "https://");
}

export function toThreads(rawDiscussions: unknown, mrWebUrl: string): Thread[] {
  const threads: Thread[] = [];
  for (const d of z.array(rawDiscussion).parse(rawDiscussions)) {
    const notes = d.notes.filter((n) => !n.system);
    const first = notes[0];
    if (!first) continue;
    const position = choosePosition(first.type === "DiffNote" ? first.position : null);
    const resolvableNotes = notes.filter((n) => n.resolvable);
    threads.push({
      id: d.id,
      kind: position ? "inline" : "general",
      position,
      resolvable: resolvableNotes.length > 0,
      resolved: resolvableNotes.length > 0 && resolvableNotes.every((n) => n.resolved === true),
      notes: notes.map((n) => ({
        id: n.id,
        authorName: n.author.name,
        authorUsername: n.author.username,
        createdAt: n.created_at,
        body: n.body,
      })),
      webUrl: `${mrWebUrl}#note_${first.id}`,
    });
  }
  return threads.sort((a, b) => a.notes[0].createdAt.localeCompare(b.notes[0].createdAt));
}

export function toDrafts(raw: unknown): DraftNote[] {
  return z.array(rawDraft).parse(raw).map((d) => ({
    id: d.id,
    body: d.note,
    position: choosePosition(d.position),
    discussionId: d.discussion_id ?? null,
  }));
}
